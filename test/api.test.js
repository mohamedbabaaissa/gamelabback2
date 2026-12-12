import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import argon2 from 'argon2';
import { createHash } from 'node:crypto';
process.env.NODE_ENV='test';process.env.REGISTER_RATE_LIMIT='1000';process.env.ORDER_RATE_LIMIT='1000';process.env.SESSION_SECRET='test-only-session-secret-that-is-long-enough';process.env.FRONTEND_URL='http://localhost:5173';
const [{default:app},{User,Product,StoreSettings,Order,Outbox,ActivityLog,PasswordReset,Session,Review,Pack,RateHit}]=await Promise.all([import('../src/app.js'),import('../src/models/index.js')]);
const {default:request}=await import('supertest');
let mongo,server,adminAgent;
test.before(async()=>{mongo=await MongoMemoryServer.create();await mongoose.connect(mongo.getUri());server=app.listen(0);await User.create({name:'Admin',email:'admin@test.local',passwordHash:await argon2.hash('Admin1234'),role:'admin'});adminAgent=request.agent(server);await adminAgent.post('/api/auth/login').send({email:'admin@test.local',password:'Admin1234'}).expect(200);});
test.after(async()=>{await mongoose.disconnect();await mongo?.stop();await new Promise(resolve=>server?.close(resolve));});
const addProduct=async(id,price=1000,stock=20)=>Product.create({_id:id,name:`Gear ${id}`,brand:'GameLab',category:'mice',price,stock,active:true,image:'https://example.test/item.png'});
const checkout=(id,qty=1,key=`key-${id}-${Math.random()}`,customer={name:'Guest Buyer',email:'guest@example.test',phone:'555-0100'})=>({idempotencyKey:key,items:[{productId:id,qty}],customer,address:{deliverTo:'home',wilaya:'Algiers',commune:'Algiers Centre',line1:'1 Test Street'}});
test('state-changing API requests reject a foreign browser origin',async()=>{await request(server).post('/api/orders').set('Origin','https://attacker.example').send({}).expect(403);});
test('production state-changing requests require an origin or referer',async()=>{const previous=process.env.NODE_ENV;process.env.NODE_ENV='production';try{await request(server).post('/api/orders').send({}).expect(403);}finally{process.env.NODE_ENV=previous;}});
test('login is limited after ten attempts from one address',async()=>{for(let attempt=1;attempt<=10;attempt++)await request(server).post('/api/auth/login').set('X-Forwarded-For','203.0.113.33').send({email:`rate-limit-${attempt}@example.test`,password:'wrong'}).expect(401);await request(server).post('/api/auth/login').set('X-Forwarded-For','203.0.113.33').send({email:'rate-limit-last@example.test',password:'wrong'}).expect(429);});
test('failed login is logged without storing the submitted email or password',async()=>{await request(server).post('/api/auth/login').send({email:'unknown@example.test',password:'NeverLogThis123'}).expect(401);const entry=await ActivityLog.findOne({action:'auth.login.failed'}).sort({at:-1});assert.ok(entry);assert.ok(entry.target);assert.doesNotMatch(JSON.stringify(entry.toJSON()),/unknown@example\.test|NeverLogThis123/);});
test('duplicate registration errors do not expose database details',async()=>{const response=await request(server).post('/api/auth/register').send({name:'Admin Duplicate',email:'admin@test.local',password:'Secure1234'}).expect(409);assert.equal(response.body.message,'A record with those details already exists.');assert.doesNotMatch(JSON.stringify(response.body),/admin@test\.local|E11000|email_1/);});
test('product writes validate fields and ignore server-managed fields',async()=>{await adminAgent.post('/api/products').send({name:'',category:'mice',price:-1}).expect(422);const response=await adminAgent.post('/api/products').send({name:'Protected fields',category:'mice',price:100,stock:2,id:'caller-id',active:false,rating:5,reviews:99}).expect(201);assert.notEqual(response.body.id,'caller-id');assert.equal(response.body.active,true);assert.equal(response.body.rating,0);assert.equal(response.body.reviews,0);});
test('registration hashes password, uses HTTP-only cookie, login and logout work',async()=>{const agent=request.agent(server);const created=await agent.post('/api/auth/register').send({name:'New Customer',email:'new@example.test',password:'Secure1234'}).expect(201);assert.equal(created.body.user.role,'user');assert.ok(!created.body.token);assert.match(created.headers['set-cookie'][0],/HttpOnly/i);const stored=await User.findOne({email:'new@example.test'}).select('+passwordHash');assert.ok(stored.passwordHash.startsWith('$argon2id$'));await agent.get('/api/auth/me').expect(200);await agent.patch('/api/auth/profile').send({email:'invalid',role:'admin'}).expect(422);await agent.get('/api/auth/me').expect(200).expect(res=>assert.equal(res.body.user.role,'user'));await agent.post('/api/auth/logout').expect(200);await agent.get('/api/auth/me').expect(401);});
test('employee permissions are enforced and role escalation is blocked',async()=>{const employee=await User.create({name:'Employee',email:'employee@example.test',passwordHash:await argon2.hash('Secure1234'),role:'employee',permissions:['products.view']});const agent=request.agent(server);await agent.post('/api/auth/login').send({email:employee.email,password:'Secure1234'}).expect(200);await addProduct('visible');await agent.get('/api/products?page=1&limit=1').expect(200).expect(res=>{assert.equal(res.headers['x-page'],'1');assert.equal(res.headers['x-page-size'],'1');assert.ok(Number(res.headers['x-total-count'])>=1);});await agent.post('/api/products').send({name:'No',category:'mice',price:1}).expect(403);await agent.get('/api/roles').expect(403);const customer=request.agent(server);await customer.post('/api/auth/login').send({email:'new@example.test',password:'Secure1234'}).expect(200);await customer.post('/api/employees').send({role:'admin',permissions:['*']}).expect(403);});
test('guest checkout recalculates prices, enforces COD, records snapshots and outbox',async()=>{await addProduct('price-check',25000,4);const body=checkout('price-check',2,'price-key');body.items[0].price=1;body.total=2;body.paymentMethod='Card';const response=await request(server).post('/api/orders').send(body).expect(201);assert.equal(response.body.items[0].price,25000);assert.equal(response.body.subtotal,50000);assert.equal(response.body.shippingCost,0);assert.equal(response.body.total,50000);assert.equal(response.body.paymentMethod,'Cash on Delivery');assert.equal((await Product.findById('price-check')).stock,2);const order=await Order.findOne({reference:response.body.id});assert.equal(await Outbox.countDocuments({orderId:order._id}),1);assert.equal(order.items[0].name,'Gear price-check');assert.equal(order.notification.status,'pending');});
test('stock is validated atomically and duplicate cart lines are combined',async()=>{await addProduct('few',100,3);await request(server).post('/api/orders').send(checkout('few',4)).expect(409);assert.equal((await Product.findById('few')).stock,3);const ok=await request(server).post('/api/orders').send({...checkout('few',2),items:[{productId:'few',qty:1},{productId:'few',qty:1}]}).expect(201);assert.equal(ok.body.items.length,1);assert.equal((await Product.findById('few')).stock,1);});
test('idempotency key prevents duplicate orders and stock deductions',async()=>{await addProduct('dedupe',500,5);const body=checkout('dedupe',1,'same-key');const first=await request(server).post('/api/orders').send(body).expect(201);const second=await request(server).post('/api/orders').send(body).expect(200);assert.equal(first.body.id,second.body.id);assert.equal(await Order.countDocuments({'notification.dedupeKey':'same-key'}),1);assert.equal((await Product.findById('dedupe')).stock,4);});
test('customers can only read their own orders',async()=>{const owner=request.agent(server);await owner.post('/api/auth/register').send({name:'Owner',email:'owner@example.test',password:'Secure1234'}).expect(201);await addProduct('owned');const made=await owner.post('/api/orders').send(checkout('owned',1,'owner-key',{name:'Owner',email:'owner@example.test',phone:'555'})).expect(201);const own=await owner.get('/api/orders/mine').expect(200);assert.equal(own.body.length,1);assert.equal(own.body[0].id,made.body.id);const other=request.agent(server);await other.post('/api/auth/register').send({name:'Other',email:'other@example.test',password:'Secure1234'}).expect(201);assert.deepEqual((await other.get('/api/orders/mine').expect(200)).body,[]);});
test('deal limits are enforced on the server and expired deals use the regular price',async()=>{for(let i=0;i<4;i++)await addProduct(`deal-${i}`,1000);await StoreSettings.create({storefront:{dealProductIds:[],dealOverrides:{}}});const tooMany={dealProductIds:['deal-0','deal-1','deal-2','deal-3'],dealOverrides:{}};await adminAgent.patch('/api/settings/storefront').send(tooMany).expect(422);const active=await adminAgent.patch('/api/settings/storefront').send({dealProductIds:['deal-0'],dealOverrides:{'deal-0':{oldPrice:1,price:1,discount:10,dealEndsAt:new Date(Date.now()+60000).toISOString()}}}).expect(200);assert.equal(active.body.storefront.dealOverrides['deal-0'].price,900);const discounted=await request(server).post('/api/orders').send(checkout('deal-0',1,'active-key')).expect(201);assert.equal(discounted.body.items[0].price,900);const currentSettings=await StoreSettings.findOne();currentSettings.storefront={dealProductIds:['deal-0'],dealOverrides:{'deal-0':{oldPrice:1000,price:500,discount:50,dealEndsAt:new Date(Date.now()-1000).toISOString()}}};await currentSettings.save();const response=await request(server).post('/api/orders').send(checkout('deal-0',1,'expired-key')).expect(201);assert.equal(response.body.items[0].price,1000);});
test('customer order creation survives unavailable email configuration',async()=>{await addProduct('mail-failure');delete process.env.EMAIL_HOST;delete process.env.STORE_ORDER_NOTIFICATION_EMAIL;const result=await request(server).post('/api/orders').send(checkout('mail-failure',1,'email-failure-key')).expect(201);const order=await Order.findOne({reference:result.body.id});assert.ok(order);assert.ok(await Outbox.findOne({orderId:order._id,status:'pending'}));});

test('failed mail delivery is retried through the outbox without cancelling its order',async()=>{await Outbox.updateMany({},{$set:{status:'sent'}});await Order.updateMany({},{$set:{'notification.status':'sent'}});await addProduct('mail-retry');delete process.env.EMAIL_HOST;delete process.env.STORE_ORDER_NOTIFICATION_EMAIL;const result=await request(server).post('/api/orders').send(checkout('mail-retry',1,'mail-retry-key')).expect(201);const order=await Order.findOne({reference:result.body.id});const {processOutbox}=await import('../src/services/email.js');await processOutbox();const saved=await Order.findById(order._id),task=await Outbox.findOne({orderId:order._id});assert.equal(saved.status,'Processing');assert.equal(saved.notification.status,'failed');assert.equal(task.status,'failed');assert.equal(task.attempts,1);await processOutbox();const retried=await Outbox.findById(task._id);assert.equal(retried.attempts,1);});


test('shipping price is recalculated for each supported delivery method',async()=>{await addProduct('shipping',7000,10);const standard=await request(server).post('/api/orders').send({...checkout('shipping',1,'shipping-standard'),address:{...checkout('shipping').address,delivery:'standard'}}).expect(201);assert.equal(standard.body.shippingCost,0);const express=await request(server).post('/api/orders').send({...checkout('shipping',1,'shipping-express'),address:{...checkout('shipping').address,delivery:'express'}}).expect(201);assert.equal(express.body.shippingCost,1500);const pickup=await request(server).post('/api/orders').send({...checkout('shipping',1,'shipping-pickup'),address:{...checkout('shipping').address,delivery:'pickup'}}).expect(201);assert.equal(pickup.body.shippingCost,0);});


test('customer reviews are pending, verified-buyer status is server-derived, and moderation updates product ratings',async()=>{await addProduct('reviewed');const customer=request.agent(server);await customer.post('/api/auth/register').send({name:'Reviewer',email:'reviewer@example.test',password:'Secure1234'}).expect(201);const submission=await customer.post('/api/reviews').send({productId:'reviewed',rating:4,title:'Good gear',body:'Works well for long gaming sessions.',verifiedBuyer:true}).expect(201);assert.equal(submission.body.status,'Pending');assert.equal(submission.body.verifiedBuyer,false);await request(server).get('/api/reviews?productId=reviewed').expect(200).expect(res=>assert.equal(res.body.length,0));await adminAgent.patch(`/api/reviews/${submission.body.id}/approve`).send({}).expect(200);const product=await Product.findById('reviewed');assert.equal(product.rating,4);assert.equal(product.reviews,1);const publicReviews=await request(server).get('/api/reviews?productId=reviewed').expect(200);assert.equal(publicReviews.body.length,1);await adminAgent.delete(`/api/reviews/${submission.body.id}`).expect(200);const updated=await Product.findById('reviewed');assert.equal(updated.rating,0);assert.equal(updated.reviews,0);});




const sha=value=>createHash('sha256').update(value).digest('hex');
const ip=n=>`198.51.100.${n}`;
const loginAs=(agent,email,password,address)=>agent.post('/api/auth/login').set('X-Forwarded-For',address).send({email,password});

test('forgot-password gives the same reply for known and unknown emails and creates a token only for real accounts',async()=>{
  const known=await User.create({name:'Forgot',email:'forgot@example.test',passwordHash:await argon2.hash('Old12345')});
  const a=await request(server).post('/api/auth/forgot-password').set('X-Forwarded-For',ip(1)).send({email:'forgot@example.test'}).expect(200);
  const b=await request(server).post('/api/auth/forgot-password').set('X-Forwarded-For',ip(1)).send({email:'nobody@example.test'}).expect(200);
  assert.deepEqual(a.body,b.body);
  for(let i=0;i<50&&!(await PasswordReset.exists({userId:known._id}));i++)await new Promise(resolve=>setTimeout(resolve,100));
  const row=await PasswordReset.findOne({userId:known._id});
  assert.ok(row);
  assert.match(row.tokenHash,/^[0-9a-f]{64}$/);
  assert.ok(row.expiresAt>new Date());
});

test('reset token works once, expires, and signs the user out everywhere',async()=>{
  const user=await User.create({name:'Reset',email:'reset@example.test',passwordHash:await argon2.hash('Old12345')});
  const victim=request.agent(server);
  await loginAs(victim,user.email,'Old12345',ip(2)).expect(200);
  await victim.get('/api/auth/me').expect(200);
  const token='test-reset-token-value-0123456789';
  await PasswordReset.create({userId:user._id,tokenHash:sha(token),expiresAt:new Date(Date.now()+60000)});
  await request(server).post('/api/auth/reset-password').set('X-Forwarded-For',ip(2)).send({token,password:'weak'}).expect(422);
  await request(server).post('/api/auth/reset-password').set('X-Forwarded-For',ip(2)).send({token,password:'NewSecure123'}).expect(200);
  await request(server).post('/api/auth/reset-password').set('X-Forwarded-For',ip(2)).send({token,password:'Another123'}).expect(400);
  await victim.get('/api/auth/me').expect(401);
  await loginAs(request(server),user.email,'Old12345',ip(2)).expect(401);
  await loginAs(request(server),user.email,'NewSecure123',ip(2)).expect(200);
  const expired='expired-token-value-0123456789abcd';
  await PasswordReset.create({userId:user._id,tokenHash:sha(expired),expiresAt:new Date(Date.now()-1000)});
  await request(server).post('/api/auth/reset-password').set('X-Forwarded-For',ip(2)).send({token:expired,password:'NewSecure456'}).expect(400);
});

test('logout revokes the session on the server and a password change signs out other devices',async()=>{
  const user=await User.create({name:'Sessions',email:'sessions@example.test',passwordHash:await argon2.hash('Old12345')});
  const first=await loginAs(request(server),user.email,'Old12345',ip(3)).expect(200);
  const stolen=first.headers['set-cookie'][0].split(';')[0];
  await request(server).get('/api/auth/me').set('Cookie',stolen).expect(200);
  await request(server).post('/api/auth/logout').set('Cookie',stolen).expect(200);
  await request(server).get('/api/auth/me').set('Cookie',stolen).expect(401);
  const a=request.agent(server),b=request.agent(server);
  await loginAs(a,user.email,'Old12345',ip(3)).expect(200);
  await loginAs(b,user.email,'Old12345',ip(3)).expect(200);
  await a.patch('/api/auth/password').send({current:'Old12345',next:'NewSecure123'}).expect(200);
  await a.get('/api/auth/me').expect(200);
  await b.get('/api/auth/me').expect(401);
});

test('disabling a customer signs them out immediately',async()=>{
  const user=await User.create({name:'Disable Me',email:'disable@example.test',passwordHash:await argon2.hash('Secure1234')});
  const agent=request.agent(server);
  await loginAs(agent,user.email,'Secure1234',ip(4)).expect(200);
  await adminAgent.patch(`/api/customers/${user.id}/status`).send({status:'disabled'}).expect(200);
  await agent.get('/api/auth/me').expect(401);
  assert.equal(await Session.countDocuments({userId:user._id}),0);
});

test('repeated wrong passwords lock one account across addresses, for real and unknown emails alike',async()=>{
  await User.create({name:'Lock',email:'lock@example.test',passwordHash:await argon2.hash('Right12345')});
  for(let i=0;i<8;i++){
    await loginAs(request(server),'lock@example.test','wrong',ip(100+i)).expect(401);
    await loginAs(request(server),'ghost@example.test','wrong',ip(120+i)).expect(401);
  }
  const real=await loginAs(request(server),'lock@example.test','Right12345',ip(140)).expect(429);
  const ghost=await loginAs(request(server),'ghost@example.test','wrong',ip(141)).expect(429);
  assert.equal(real.body.message,ghost.body.message);
});

test('successful logins do not use up the per-address login allowance',async()=>{
  await User.create({name:'Many',email:'many@example.test',passwordHash:await argon2.hash('Secure1234')});
  for(let i=0;i<12;i++)await loginAs(request(server),'many@example.test','Secure1234',ip(77)).expect(200);
});

test('rate counters are shared through the database and restart after their window',async()=>{
  const {bump,peek,clear}=await import('../src/services/rateStore.js');
  const key=`test:${Date.now()}`;
  assert.equal((await bump(key,60000)).totalHits,1);
  assert.equal((await bump(key,60000)).totalHits,2);
  assert.equal(await peek(key),2);
  await RateHit.updateOne({key},{$set:{resetAt:new Date(Date.now()-1)}});
  assert.equal(await peek(key),0);
  assert.equal((await bump(key,60000)).totalHits,1);
  await clear(key);
  assert.equal(await peek(key),0);
});

test('addresses with dots, plus tags and capitals sign in exactly as typed (case-insensitive)',async()=>{
  const agent=request.agent(server);
  const created=await agent.post('/api/auth/register').send({name:'Dotted',email:'John.Doe+Shop@Gmail.com',password:'Secure1234'}).expect(201);
  assert.equal(created.body.user.email,'john.doe+shop@gmail.com');
  await loginAs(request(server),'john.doe+shop@gmail.com','Secure1234',ip(5)).expect(200);
  await loginAs(request(server),'JOHN.DOE+SHOP@GMAIL.COM','Secure1234',ip(5)).expect(200);
});

test('changing email requires the current password',async()=>{
  await User.create({name:'Change',email:'chg@example.test',passwordHash:await argon2.hash('Secure1234')});
  const agent=request.agent(server);
  await loginAs(agent,'chg@example.test','Secure1234',ip(6)).expect(200);
  await agent.patch('/api/auth/profile').send({email:'chg2@example.test'}).expect(400);
  await agent.patch('/api/auth/profile').send({email:'chg2@example.test',currentPassword:'wrong'}).expect(400);
  await agent.patch('/api/auth/profile').send({email:'chg2@example.test',currentPassword:'Secure1234'}).expect(200).expect(res=>assert.equal(res.body.user.email,'chg2@example.test'));
  await agent.patch('/api/auth/profile').send({name:'New Name'}).expect(200);
});

test('admins can update an order by its reference; cancelling restocks and cannot be repeated',async()=>{
  await addProduct('cancel-me',1000,5);
  const placed=await request(server).post('/api/orders').send(checkout('cancel-me',2,'cancel-key')).expect(201);
  assert.equal((await Product.findById('cancel-me')).stock,3);
  await adminAgent.patch(`/api/orders/${placed.body.id}/status`).send({status:'Shipped'}).expect(200).expect(res=>assert.equal(res.body.status,'Shipped'));
  await adminAgent.patch(`/api/orders/${placed.body.id}/status`).send({status:'Cancelled'}).expect(200);
  assert.equal((await Product.findById('cancel-me')).stock,5);
  await adminAgent.patch(`/api/orders/${placed.body.id}/status`).send({status:'Processing'}).expect(404);
  assert.equal((await Product.findById('cancel-me')).stock,5);
});

test('checkout refuses fractional, non-numeric and oversized quantities and honeypot fills',async()=>{
  await addProduct('guard',100,100);
  for(const qty of ['abc',1.5,0,11,null])await request(server).post('/api/orders').send(checkout('guard',qty,`guard-${String(qty)}`)).expect(422);
  await request(server).post('/api/orders').send({...checkout('guard',1,'guard-many'),items:[{productId:'guard',qty:10},{productId:'guard-2',qty:10},{productId:'guard-3',qty:5}]}).expect(422);
  await request(server).post('/api/orders').send({...checkout('guard',1,'guard-bot'),hp:'bot was here'}).expect(400);
  await request(server).post('/api/orders').send({items:[null],customer:null,address:'x'}).expect(422);
  assert.equal((await Product.findById('guard')).stock,100);
});

test('operator objects in query strings are ignored',async()=>{
  await addProduct('ops-a');
  const all=await request(server).get('/api/products').expect(200);
  const filtered=await request(server).get('/api/products?category[$ne]=mice').expect(200);
  assert.equal(filtered.body.length,all.body.length);
});

test('public reviews hide customer ids and one customer cannot review a product twice',async()=>{
  await addProduct('rev-priv');
  await Review.create({productId:'rev-priv',productName:'x',customerId:new mongoose.Types.ObjectId(),customerName:'A',rating:5,title:'Great',body:'Really great product.',status:'Approved'});
  const response=await request(server).get('/api/reviews?productId=rev-priv').expect(200);
  assert.equal(response.body.length,1);
  assert.equal(response.body[0].customerId,undefined);
  const user=await User.create({name:'Twice',email:'twice@example.test',passwordHash:await argon2.hash('Secure1234')});
  const agent=request.agent(server);
  await loginAs(agent,user.email,'Secure1234',ip(8)).expect(200);
  const review={productId:'rev-priv',rating:4,title:'Fine',body:'Works well enough for me.'};
  await agent.post('/api/reviews').send(review).expect(201);
  await agent.post('/api/reviews').send(review).expect(409);
});

test('public packs leave out products that were removed from sale',async()=>{
  await addProduct('pack-live');
  await Product.create({_id:'pack-gone',name:'Gone',brand:'GameLab',category:'mice',price:1,stock:1,active:false});
  await Pack.create({name:'Pack A',productIds:['pack-live','pack-gone'],price:100});
  const response=await request(server).get('/api/packs').expect(200);
  const pack=response.body.find(item=>item.name==='Pack A');
  assert.deepEqual(pack.products.map(product=>product.id),['pack-live']);
});
