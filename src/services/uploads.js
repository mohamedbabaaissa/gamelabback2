import multer from 'multer';
import {v2 as cloudinary} from 'cloudinary';
cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET,secure:true});
const storage=multer.memoryStorage();
export const uploadImage=multer({storage,limits:{fileSize:10*1024*1024},fileFilter:(req,file,cb)=>cb(null,['image/jpeg','image/png','image/webp'].includes(file.mimetype))});
// Validate file signatures before sending to persistent Cloudinary storage.
export async function persistImage(req,res,next){if(!req.file)return next();const b=req.file.buffer;const type=b[0]===0xff&&b[1]===0xd8?'jpg':b.subarray(0,4).equals(Buffer.from([0x89,0x50,0x4e,0x47]))?'png':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null;if(!type)return res.status(415).json({message:'Unsupported image file.'});try{const result=await new Promise((resolve,reject)=>{const stream=cloudinary.uploader.upload_stream({folder:'gamelab',resource_type:'image',format:type},(e,v)=>e?reject(e):resolve(v));stream.end(b);});req.uploadedUrl=result.secure_url;next();}catch(e){next(e);}}
