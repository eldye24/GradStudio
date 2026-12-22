import {Router} from 'express';
import {z} from 'zod';
import {authenticate,requireRoles} from '../middleware/auth.js';
import {HttpError} from '../middleware/http-error.js';
import * as service from '../services/admin.js';
const invalid=(details,message='Invalid Admin account payload.')=>new HttpError(400,'VALIDATION_ERROR',message,details);
export function adminRouter(deps){const router=Router();router.use(authenticate(deps));
 router.use('/accounts',requireRoles(['Superadmin'],'Only Superadmin can manage Admin accounts.'));
 router.get('/accounts',async(req,res)=>res.json(await service.listAccounts(deps)));
 router.post('/accounts',async(req,res)=>{const b=req.body,details=[];
 if(typeof b?.fullName!=='string'||b.fullName.trim().length<2||b.fullName.trim().length>80||b.fullName.includes('\0'))details.push({field:'fullName',message:'Full name must contain 2 to 80 characters.'});
 if(!z.email({pattern:z.regexes.html5Email}).max(120).safeParse(b?.email).success)details.push({field:'email',message:'Email must be a valid email address.'});
 if(typeof b?.password!=='string'||b.password.length<6||b.password.length>72)details.push({field:'password',message:'Password must be a string between 6 and 72 characters.'});
 if(details.length)throw invalid(details);res.status(201).json(await service.createAccount(deps,{fullName:b.fullName.trim(),email:b.email,password:b.password}));});
 router.patch('/accounts/:accountId/status',async(req,res)=>{const details=[];if(!req.params.accountId.trim()||req.params.accountId.includes('\0'))details.push({field:'accountId',message:'Invalid account identifier.'});if(typeof req.body?.active!=='boolean')details.push({field:'active',message:'active must be a boolean.'});if(details.length)throw invalid(details);res.json(await service.setStatus(deps,req.params.accountId,req.body.active));});
 router.get('/settings',requireRoles(['Superadmin','Admin']),async(req,res)=>res.json(await service.readSettings(deps)));
 router.put('/settings',requireRoles(['Superadmin'],'Only Superadmin can change system settings.'),async(req,res)=>{
 const b=req.body,details=[],time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
 for(const group of ['weekdayHours','weekendHours']){
 const h=b?.[group];
 for(const f of ['openTime','closeTime'])if(typeof h?.[f]!=='string'||!time.test(h[f]))details.push({field:group+'.'+f,message:'Time must use HH:mm.'});
 if(time.test(h?.openTime)&&time.test(h?.closeTime)&&h.openTime>=h.closeTime)details.push({field:group+'.closeTime',message:'Closing time must be after opening time.'});
 }
 if(!Number.isInteger(b?.reminderHoursBefore)||b.reminderHoursBefore<1||b.reminderHoursBefore>168)details.push({field:'reminderHoursBefore',message:'reminderHoursBefore must be an integer between 1 and 168.'});
 if(details.length)throw invalid(details,'Invalid studio settings.');res.json(await service.saveSettings(deps,b));
 });
 router.use((error,req,res,next)=>next(error instanceof URIError?invalid([{field:'accountId',message:'Invalid URL encoding.'}]):error));return router;}

