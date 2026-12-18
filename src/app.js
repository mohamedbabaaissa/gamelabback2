import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import api from './routes/api.js';
import {errorHandler,sanitize,logActivity} from './middleware/security.js';
import {MongoRateStore} from './services/rateStore.js';
const app=express();
const localApiOrigin=`http://localhost:${process.env.PORT||4000}`;
const configuredFrontendOrigin=process.env.FRONTEND_URL?new URL(process.env.FRONTEND_URL).origin:null;
if(process.env.NODE_ENV==='production'&&!configuredFrontendOrigin)throw new Error('FRONTEND_URL must be configured in production.');
const allowedFrontendOrigins=new Set([configuredFrontendOrigin,...(process.env.NODE_ENV==='production'?[]:['http://localhost:5173'])].filter(Boolean));
// Number of reverse proxies in front of this server (Render only = 1; Vercel rewrite + Render = 2).
app.set('trust proxy',Number(process.env.TRUST_PROXY_HOPS||1));app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],baseUri:["'self'"],objectSrc:["'none'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'",'https://fonts.googleapis.com'],fontSrc:["'self'",'https://fonts.gstatic.com','data:'],imgSrc:["'self'",'data:','blob:','https:'],connectSrc:["'self'",process.env.API_ORIGIN||localApiOrigin],upgradeInsecureRequests:process.env.NODE_ENV==='production'?[]:null}}}));app.use(compression());app.use(cors({origin(origin,callback){if(!origin)return callback(null,false);let normalized;try{normalized=new URL(origin).origin;}catch{return callback(null,false);}return callback(null,allowedFrontendOrigins.has(normalized));},credentials:true,exposedHeaders:['X-Total-Count','X-Page','X-Page-Size','X-Page-Count']}));app.use(express.json({limit:'1mb'}));app.use(cookieParser(process.env.SESSION_SECRET));app.use(sanitize);
const apiRateLimit=rateLimit({windowMs:15*60*1000,limit:600,standardHeaders:true,legacyHeaders:false,message:{message:'Too many requests. Try again later.'}});
const writeRateLimit=rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:true,legacyHeaders:false,message:{message:'Too many changes. Try again later.'}});
// Sensitive limits are stored in MongoDB so they survive restarts and are shared by every instance.
const strictLimit=(name,options)=>rateLimit({standardHeaders:true,legacyHeaders:false,store:new MongoRateStore(name),...options});
const registrationRateLimit=strictLimit('register',{windowMs:60*60*1000,limit:Number(process.env.REGISTER_RATE_LIMIT||5),message:{message:'Too many registration attempts. Try again later.'}});
app.use('/api',apiRateLimit);
// Successful logins are not counted, so real customers behind a shared address are not locked out.
app.use('/api/auth/login',strictLimit('login',{windowMs:15*60*1000,limit:10,skipSuccessfulRequests:true,message:{message:'Too many login attempts. Try again later.'}}));
app.use('/api/auth/forgot-password',strictLimit('forgot',{windowMs:60*60*1000,limit:5,message:{message:'Too many reset requests. Try again later.'}}));
app.use('/api/auth/reset-password',strictLimit('reset',{windowMs:60*60*1000,limit:10,message:{message:'Too many attempts. Try again later.'}}));
app.use('/api/auth/register',registrationRateLimit);
app.use('/api',(req,res,next)=>['POST','PATCH','PUT','DELETE'].includes(req.method)?writeRateLimit(req,res,next):next());
app.use('/api',(req,res,next)=>{
  if(!['POST','PATCH','PUT','DELETE'].includes(req.method))return next();
  const requestOrigin=req.get('origin')||req.get('referer');
  if(!requestOrigin)return process.env.NODE_ENV==='test'?next():res.status(403).json({message:'Request origin is required.'});
  try{if(!allowedFrontendOrigins.has(new URL(requestOrigin).origin))return res.status(403).json({message:'Request origin is not allowed.'});}
  catch{return res.status(403).json({message:'Request origin is not allowed.'});}
  next();
});
app.post('/api/orders',strictLimit('orders',{windowMs:60*60*1000,limit:Number(process.env.ORDER_RATE_LIMIT||15),message:{message:'Too many orders from this network. Try again later.'}}));
app.get('/health',(req,res)=>res.json({ok:true}));
app.use((req,res,next)=>{res.on('finish',()=>{if(req.originalUrl.startsWith('/api/')&&(req.user||req.originalUrl.split('?')[0]==='/api/orders')&&['POST','PATCH','PUT','DELETE'].includes(req.method)&&res.statusCode<400){const target=req.params.id||req.params.section||req.body?.name||req.body?.email||req.originalUrl.split('?')[0];void logActivity(req.user,`${req.method.toLowerCase()} ${req.originalUrl.split('?')[0]}`,String(target||''));}});next();});
app.use('/api',api);app.use(errorHandler);
export default app;

