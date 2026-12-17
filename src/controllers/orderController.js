import { Idempotency, Order, Outbox, Product, StoreSettings } from '../models/index.js';
import { activeDeal } from '../services/pricing.js';
import { deliveryPrice } from '../services/delivery.js';
import { verifyTurnstile } from '../services/turnstile.js';
const errorResponse=(res,error)=>res.status(error.status||400).json({message:error.status?error.message:'Request could not be completed.'});
const settings=async()=>{let value=await StoreSettings.findOne();if(!value)value=await StoreSettings.create({});return value;};
export const orderView=order=>{const value=order.toJSON?order.toJSON():order;return {...value,id:value.reference,date:new Date(value.date).toISOString().slice(0,10),userId:String(value.userId||'guest'),customer:value.customer?.name||'Guest',email:value.customer?.email||'',method:value.paymentMethod,payState:value.paymentStatus,address:{...value.address,name:value.customer?.name,email:value.customer?.email,phone:value.customer?.phone,city:value.address?.commune,state:value.address?.wilaya}};};
export async function createOrder(req,res){
 const body=req.body&&typeof req.body==='object'&&!Array.isArray(req.body)?req.body:{};
 const {items=[],idempotencyKey}=body,customer=body.customer&&typeof body.customer==='object'?body.customer:{},address=body.address&&typeof body.address==='object'?body.address:{};
 if(body.hp)return res.status(400).json({message:'Request could not be completed.'});
 if(!Array.isArray(items)||!items.length||items.length>50)return res.status(422).json({message:'Your cart must contain between 1 and 50 line items.'});
 const shortText=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.trim().length<=max;
 if(!shortText(customer.name,120)||!shortText(customer.email,254)||!shortText(customer.phone,40)||!shortText(address.wilaya,100)||!shortText(address.commune,100)||!shortText(address.line1,240)||!shortText(address.deliverTo,80)||(address.notes!==undefined&&typeof address.notes!=='string')||(address.notes||'').length>1000)return res.status(422).json({message:'Complete valid customer and delivery details.'});
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))return res.status(422).json({message:'Enter a valid customer email.'});
 const key=String(idempotencyKey||req.get('Idempotency-Key')||'').slice(0,100);
 if(key){const prior=await Idempotency.findOne({key});if(prior?.orderId){const old=await Order.findById(prior.orderId);if(old&&(!old.userId||String(old.userId)===String(req.user?._id)))return res.status(200).json(orderView(old));}else if(prior)return res.status(409).json({message:'This checkout is already being processed. Please retry shortly.'});}
 if(!await verifyTurnstile(body.turnstileToken,req.ip))return res.status(400).json({message:'Please complete the verification and try again.'});
 const combined=new Map();for(const item of items){const id=String(item?.productId||''),qty=Number(item?.qty);if(!id||!Number.isInteger(qty)||qty<1||qty>10)return res.status(422).json({message:'Invalid product quantity.'});combined.set(id,(combined.get(id)||0)+qty);}
 if([...combined.values()].reduce((a,b)=>a+b,0)>20)return res.status(422).json({message:'An order can contain at most 20 units in total.'});
 const pricedItems=[];for(const[id,qty]of combined){if(qty>10)return res.status(422).json({message:'A maximum of 10 units per product is allowed.'});const product=await Product.findById(id);if(!product||!product.active)return res.status(409).json({message:'A product in your cart is no longer available.'});if(product.stock<qty)return res.status(409).json({message:`Insufficient stock for ${product.name}.`});const store=await settings(),deal=activeDeal(product,store.storefront),price=deal?.price??product.price;pricedItems.push({productId:product.id,name:product.name,brand:product.brand,image:product.image,qty,price,regularPrice:deal?.oldPrice??price});}
 const subtotal=pricedItems.reduce((sum,item)=>sum+item.price*item.qty,0),delivery=['standard','express','pickup'].includes(address.delivery)?address.delivery:'standard',shippingCost=deliveryPrice(address.wilaya,address.deliverTo);
 if(shippingCost===null)return res.status(422).json({message:'Delivery is not available for the selected wilaya and destination.'});
 const total=subtotal+shippingCost;
 const reserved=[];let idempotency=null,savedOrder=null;
 try{
  if(key){try{idempotency=await Idempotency.create({key});}catch(error){if(error.code===11000){const prior=await Idempotency.findOne({key});if(prior?.orderId){const old=await Order.findById(prior.orderId);if(old&&(!old.userId||String(old.userId)===String(req.user?._id)))return res.status(200).json(orderView(old));}return res.status(409).json({message:'This checkout is already being processed. Please retry shortly.'});}throw error;}}
  for(const item of pricedItems){const changed=await Product.updateOne({_id:item.productId,active:true,stock:{$gte:item.qty}},{$inc:{stock:-item.qty}});if(changed.modifiedCount!==1)throw Object.assign(new Error(`Insufficient stock for ${item.name}.`),{status:409});reserved.push(item);}
  savedOrder=await Order.create({userId:req.user?._id||null,reference:`GL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`,customer:{name:String(customer.name).trim(),email:String(customer.email).trim(),phone:String(customer.phone).trim()},address:{deliverTo:address.deliverTo,delivery,wilaya:address.wilaya,commune:address.commune,line1:address.line1,notes:address.notes||''},items:pricedItems,subtotal,shippingCost,total,paymentMethod:'Cash on Delivery',notification:{dedupeKey:key||undefined}});
  if(idempotency){idempotency.orderId=savedOrder._id;await idempotency.save();}
  try{await Outbox.create({orderId:savedOrder._id});}catch(error){console.error('Could not enqueue order notification; reconciliation will retry.',error.message);}
  if(req.user){req.user.orders++;req.user.spent+=total;await req.user.save();}
  return res.status(201).json(orderView(savedOrder));
 }catch(error){if(!savedOrder){for(const item of reserved)await Product.updateOne({_id:item.productId},{$inc:{stock:item.qty}}).catch(()=>{});if(idempotency)await Idempotency.deleteOne({_id:idempotency._id}).catch(()=>{});return errorResponse(res,error);}console.error('Post-order task failed; order was saved.',error.message);return res.status(201).json(orderView(savedOrder));}
}
