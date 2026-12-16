import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { HttpError } from '../middleware/http-error.js';
import { createBooking, bookingList, bookingDetail } from '../services/bookings.js';
import { uploadPreviews } from '../services/previews.js';

export function bookingsRouter(dependencies) {
  const router=Router();
  router.use(authenticate(dependencies));
  router.post('/:bookingId/previews',requireRoles(['Staff']),async(req,res)=>res.status(201).json(await uploadPreviews(dependencies,req.auth.user,req.params.bookingId,req,res)));
  router.post('/',requireRoles(['Admin']),async (req,res)=>res.status(201).json(await createBooking(dependencies,req.auth.user,req.body)));
  router.get('/',requireRoles(['Customer','Admin']),async (req,res)=>res.json(await bookingList(dependencies,req.auth.user,new URLSearchParams(req.originalUrl.split('?').slice(1).join('?')))));
  router.get('/:bookingId',requireRoles(['Customer','Admin','Staff']),async (req,res)=>res.json(await bookingDetail(dependencies,req.auth.user,req.params.bookingId)));
  router.use((error,req,res,next)=>{
    if(error instanceof URIError) return next(new HttpError(400,'VALIDATION_ERROR','Invalid path parameters.',[{field:'bookingId',message:'bookingId must use valid URL encoding.'}]));
    next(error);
  });
  return router;
}
