import Reminder from '../models/Reminder.js';
import Document from '../models/Document.js';
import { parseDate, today } from '../utils/dates.js';

export async function getReminders(req, res, next) {
  try {
    const reminders = await Reminder.find({ user: req.user._id, isRead: { $ne: true } })
      .sort({ dueDate: 1 }).lean();
    res.json({ success: true, data: reminders });
  } catch (error) { next(error); }
}

export async function addReminder(req, res, next) {
  try {
    const user = req.user._id;
    const { documentId, carId, dueDate } = req.body;
    const date = parseDate(dueDate);
    if (!date || date < today()) return res.status(400).json({ message: 'Choose today or a future date.' });
    if (typeof documentId !== 'string' || typeof carId !== 'string') return res.status(400).json({ message: 'Select a car and document.' });
    const doc = await Document.findOne({ _id: documentId, car: carId, user });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });
    const filter = { user, document: doc._id, kind: 'manual' };
    const reminder = await Reminder.findOneAndUpdate(filter, {
      car: doc.car, dueDate: date, title: doc.docType + ' reminder', emailSent: false, isRead: false,
    }, { upsert: true, returnDocument: 'after', runValidators: true });
    res.status(201).json({ success: true, data: reminder });
  } catch (error) { next(error); }
}

export async function deleteReminder(req, res, next) {
  try {
    const filter = { _id: req.params.id, user: req.user._id };
    const result = await Reminder.findOneAndUpdate(filter, { isRead: true });
    if (!result) return res.status(404).json({ message: 'Reminder not found.' });
    res.json({ success: true });
  } catch (error) { next(error); }
}
