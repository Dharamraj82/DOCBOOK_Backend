const express = require("express");
const router = express.Router();
const AppointmentModel = require("../models/Appointment");
const {getAllAppointments,} = require("../controllers/appointmentController");

// Create available appointment slot
router.get("/", getAllAppointments);


module.exports = router;
