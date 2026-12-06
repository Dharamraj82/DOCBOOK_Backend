const AppointmentModel = require("../models/Appointment");
const DoctorModel = require("../models/Doctor");

// Create available appointment slot
const createSlot = async (req, res) => {
  try {
    const { doctorId, date, time } = req.body;

    const doctor = await DoctorModel.exists({ _id: doctorId });
    if (!doctor) return res.status(404).json({ message: "Doctor not found" });

    const slot = { doctorId, date, time };
    const reopened = await AppointmentModel.findOneAndUpdate(
      { ...slot, status: "cancelled", patientId: null },
      { $set: { status: "available" }, $unset: { cancelledBy: "", cancelledTime: "" } }
    );
    if (!reopened) await AppointmentModel.create({ ...slot, status: "available" });

    res.status(201).json({
      message: reopened ? "Appointment slot reopened." : "Appointment slot created.",
      success: true,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "Slot already exists", success: false });
    }
    console.log(err);
    res.status(500).json({ message: "Server Error", error: err });
  }
};

// Get all appointments doctor
const getAppointments = async (req, res) => {
  try {
    const { doctorId } = req.body;

    const appointments = await AppointmentModel.find({ doctorId }).populate(
      "patientId",
      "name email phone gender age"
    );
    res.status(200).json({ success: true, appointments });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err });
  }
};

// Update status of an appointment (completed or cancelled)
const updateAppointmentStatus = async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const { doctorId, status, expectedStatus } = req.body;
    const nextStatus = typeof status === "string" ? status.toLowerCase() : "";
    const allowedStatuses = nextStatus === "completed" ? ["booked"] : ["available", "booked"];
    if (!["completed", "cancelled"].includes(nextStatus) ||
      (expectedStatus !== undefined && !allowedStatuses.includes(expectedStatus))) {
      return res.status(400).json({ message: "Invalid appointment status change", success: false });
    }

    const identity = { _id: appointmentId, doctorId };
    const statusChange = nextStatus === "completed"
      ? { status: nextStatus, completedTime: new Date() }
      : { status: nextStatus, cancelledTime: new Date(), cancelledBy: "doctor" };
    const appointment = await AppointmentModel.findOneAndUpdate(
      { ...identity, status: expectedStatus ?? { $in: allowedStatuses } },
      { $set: statusChange },
      { new: true, runValidators: true }
    );
    if (!appointment) {
      if (await AppointmentModel.exists(identity)) {
        return res.status(409).json({ message: "Appointment status changed. Refresh the schedule and try again.", success: false });
      }
      return res.status(404).json({ message: "Appointment not found", success: false });
    }

    return res.status(200).json({
      message: "Appointment status updated successfully",
      success: true,
      appointment,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

// Delete appointment
const deleteAppointment = async (req, res) => {
  try {
    const { doctorId } = req.body;
    const appointmentId = req.params.id;

    const appointment = await AppointmentModel.findOneAndDelete({
      _id: appointmentId,
      doctorId: doctorId,
    });

    if (!appointment) {
      return res
        .status(404)
        .json({ message: "Appointment not found or already deleted" });
    }

    res.status(200).json({ message: "Appointment deleted", success: true });
  } catch (err) {
    console.log(err);

    res.status(500).json({ message: "Server Error", error: err });
  }
};

// Get doctor's own profile
const getDoctorProfile = async (req, res) => {
  try {
    const doctorId = req.params.id;

    const doctor = await DoctorModel.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }
    res.status(200).json({ success: true, doctor });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err });
  }
};

// Update doctor profile
const updateDoctorProfile = async (req, res) => {
  try {
    const doctorId = req.params.id;
    const updateData = req.body;

    const updatedDoctor = await DoctorModel.findByIdAndUpdate(
      doctorId,
      updateData,
      { new: true } // Return the updated document
    );

    if (!updatedDoctor) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }

    res.status(200).json({
      success: true,
      message: "Doctor profile updated successfully",
      updatedDoctor,
    });
  } catch (err) {
    console.error("Update error:", err);
    res
      .status(500)
      .json({ success: false, message: "Server error", error: err });
  }
};

module.exports = {
  createSlot,
  getAppointments,
  updateAppointmentStatus,
  deleteAppointment,
  getDoctorProfile,
  updateDoctorProfile,
};
