import Car from '../models/Car.js';
import Document from '../models/Document.js';
import Reminder from '../models/Reminder.js';
import { removeFile } from '../utils/files.js';

function carValues(body) {
  const allowed = ['brand', 'model', 'year', 'registrationNumber', 'fuelType', 'transmission', 'mileage', 'color'];
  const values = Object.fromEntries(allowed.filter(key => key in body).map(key => [key, body[key]]));
  if (typeof values.registrationNumber === 'string') {
    values.registrationNumber = values.registrationNumber.replace(/\s+/g, '').toUpperCase();
  }
  return values;
}

// @desc    Get all cars for logged in user
// @route   GET /api/cars
// @access  Private
export const getCars = async (req, res, next) => {
  try {
    const cars = await Car.find({ user: req.user._id });
    res.json({ success: true, data: cars });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a new car
// @route   POST /api/cars
// @access  Private
export const addCar = async (req, res, next) => {
  try {
    const values = carValues(req.body);
    const car = await Car.create({ ...values, user: req.user._id });
    res.status(201).json({ success: true, data: car });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'This registration number is already in use.' });
    next(error);
  }
};

// @desc    Update a car
// @route   PUT /api/cars/:id
// @access  Private
export const updateCar = async (req, res, next) => {
  try {
    const car = await Car.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id }, { $set: carValues(req.body) },
      { returnDocument: 'after', runValidators: true }
    );
    if (!car) return res.status(404).json({ success: false, message: 'Car not found.' });
    res.json({ success: true, data: car });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'This registration number is already in use.' });
    next(error);
  }
};

// @desc    Delete a car
// @route   DELETE /api/cars/:id
// @access  Private
export const deleteCar = async (req, res, next) => {
  try {
    const car = await Car.findById(req.params.id);

    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found' });
    }

    if (car.user.toString() !== req.user._id.toString()) {
      return res.status(401).json({ success: false, message: 'Not authorized to delete this car' });
    }

    // Cascade delete documents and physical files
    const filter = { user: req.user._id, car: req.params.id };
    await car.deleteOne();
    const docs = await Document.find(filter).select('fileUrl').lean();
    for (const doc of docs) await removeFile(doc.fileUrl);
    await Promise.all([Document.deleteMany(filter), Reminder.deleteMany(filter)]);
    res.json({ success: true, data: {} });
  } catch (error) {
    next(error);
  }
};
