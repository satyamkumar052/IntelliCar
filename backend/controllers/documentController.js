import fs from 'node:fs';
import axios from 'axios';
import FormData from 'form-data';
import Document from '../models/Document.js';
import Car from '../models/Car.js';
import Reminder from '../models/Reminder.js';
import { matchesFormat } from '../middleware/uploadMiddleware.js';
import { localFile, removeFile } from '../utils/files.js';
import { parseDate, statusFor } from '../utils/dates.js';

function publicRecord(doc) {
  const { _id, car, docType, expiryDate, issueDate, status } = doc;
  return { _id, car, docType, expiryDate, issueDate, status };
}

async function scan(file) {
  if (file.mimetype === 'application/pdf') return {};
  const form = new FormData();
  form.append('file', fs.createReadStream(file.path), { filename: file.filename });
  try {
    const url = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
    const { data } = await axios.post(url + '/api/ocr', form, {
      headers: form.getHeaders(), timeout: 12000, maxRedirects: 0,
    });
    return data || {};
  } catch {
    return {};
  }
}

export async function uploadDocument(req, res, next) {
  if (!req.file) return res.status(400).json({ message: 'Choose a document to upload.' });
  const user = req.user._id;
  const car = req.params.carId;
  try {
    if (!await Car.exists({ _id: car, user })) return res.status(404).json({ message: 'Car not found.' });
    if (req.file.size > 5000000 || !await matchesFormat(req.file)) {
      return res.status(400).json({ message: 'The file does not match its format or exceeds 5 MB.' });
    }
    const manual = parseDate(req.body.expiryDate);
    if (req.body.expiryDate && !manual) return res.status(400).json({ message: 'Enter a valid expiry date.' });
    const ocr = manual && req.body.docType ? {} : await scan(req.file);
    const docType = req.body.docType || ocr.docType || 'Other';
    const expiryDate = manual || parseDate(ocr.expiryDate);
    const document = await Document.create({
      user, car, docType, expiryDate, issueDate: parseDate(ocr.issueDate),
      fileData: await fs.promises.readFile(req.file.path), mimeType: req.file.mimetype,
      status: statusFor(expiryDate), extractedText: ocr.rawText?.slice(0, 500),
    });
    if (!await Car.exists({ _id: car, user })) {
      await document.deleteOne();
      return res.status(404).json({ message: 'Car removed during upload.' });
    }
    if (document.status === 'expiring_soon') {
      await Reminder.updateOne({ user, document: document._id, kind: 'expiry' }, {
        $setOnInsert: { car, title: docType + ' renewal', dueDate: expiryDate },
      }, { upsert: true }).catch(() => console.error('Could not schedule reminder, retrying on daily check.'));
    }
    res.status(201).json({ success: true, data: publicRecord(document) });
  } catch (error) { next(error); }
  finally { await removeFile('/uploads/' + req.file.filename); }
}

export async function getDocuments(req, res, next) {
  try {
    const filter = { user: req.user._id };
    if (req.params.carId) filter.car = req.params.carId;
    const fields = filter.car ? 'docType expiryDate issueDate car createdAt updatedAt' : 'docType expiryDate car';
    const docs = await Document.find(filter).select(fields).sort({ createdAt: -1 }).lean();
    for (const doc of docs) doc.status = statusFor(doc.expiryDate);
    res.json({ success: true, data: docs });
  } catch (error) { next(error); }
}

export async function getFile(req, res, next) {
  try {
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id })
      .select('fileUrl mimeType +fileData');
    if (!doc) return res.status(404).json({ message: 'Document not found.' });
    res.set('Cache-Control', 'private, no-store');
    if (doc.fileData?.length && doc.mimeType) return res.type(doc.mimeType).send(doc.fileData);

    const file = localFile(doc.fileUrl);
    const missing = () => res.status(410).json({ message: 'File no longer available. Upload another copy.' });
    if (!file) return missing();
    res.sendFile(file, error => {
      if (!error) return;
      if (error.code === 'ENOENT' && !res.headersSent) return missing();
      next(error);
    });
  } catch (error) { next(error); }
}

export async function updateExpiry(req, res, next) {
  try {
    const expiryDate = parseDate(req.body.expiryDate);
    if (!expiryDate) return res.status(400).json({ message: 'Enter a valid expiry date.' });
    const user = req.user._id;
    const doc = await Document.findOneAndUpdate({ _id: req.params.id, user },
      { expiryDate, status: statusFor(expiryDate) }, { returnDocument: 'after' });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });
    const auto = { document: doc._id, user, kind: 'expiry' };
    if (doc.status === 'expiring_soon') {
      await Reminder.updateOne(auto, { car: doc.car, title: doc.docType + ' renewal', dueDate: expiryDate, isRead: false }, { upsert: true });
    } else {
      await Reminder.deleteMany(auto);
    }
    res.json({ success: true, data: publicRecord(doc) });
  } catch (error) { next(error); }
}

export async function deleteDocument(req, res, next) {
  try {
    const user = req.user._id;
    const doc = await Document.findOneAndDelete({ _id: req.params.id, user });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });
    await Promise.all([removeFile(doc.fileUrl), Reminder.deleteMany({ user, document: doc._id })]);
    res.json({ success: true });
  } catch (error) { next(error); }
}
