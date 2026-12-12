import 'dotenv/config';import {connectDB} from './config/db.js';import {Product} from './models/index.js';import {PRODUCTS} from './seedData/demoProducts.js';
await connectDB();for(const p of PRODUCTS)await Product.updateOne({_id:p.id},{$setOnInsert:{...p,active:true}},{upsert:true});console.log('Inserted missing demonstration products only.');process.exit(0);


