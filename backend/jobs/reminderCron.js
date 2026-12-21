import cron from 'node-cron';
import Document from '../models/Document.js';
import Reminder from '../models/Reminder.js';
import User from '../models/User.js';
import sendEmail from '../utils/sendEmail.js';
import { day, today, daysLeft } from '../utils/dates.js';

async function notify(reminder, date, deliver) {
  if (!deliver || reminder.isRead) return;
  const user = await User.findById(reminder.user).select('email').lean();
  if (!user?.email) return;

  // Claim this day's delivery before sending, including when multiple API instances run.
  const claim = await Reminder.findOneAndUpdate({
    _id: reminder._id, dueDate: reminder.dueDate, isRead: { $ne: true },
    $or: [{ lastEmailed: null }, { lastEmailed: { $lt: date } }],
  }, { lastEmailed: date });
  if (!claim) return;
  try {
    await deliver({
      email: user.email,
      subject: 'IntelliCar reminder',
      message: reminder.title + ' is due on ' + reminder.dueDate.toISOString().slice(0, 10) + '. Open your document vault to review the details.',
    });
    await Reminder.updateOne({ _id: reminder._id, lastEmailed: date }, { emailSent: true });
  } catch {
    await Reminder.updateOne({ _id: reminder._id, lastEmailed: date }, { $unset: { lastEmailed: 1 } });
    console.error('Reminder delivery failed.');
  }
}

export async function checkReminders(date = today(), deliver = null) {
  await Document.updateMany({ expiryDate: { $lt: date }, status: { $ne: 'expired' } }, { status: 'expired' });
  const upcoming = { expiryDate: { $gte: date, $lt: new Date(+date + 31 * day) } };
  await Document.updateMany({ ...upcoming, status: { $ne: 'expiring_soon' } }, { status: 'expiring_soon' });
  for await (const doc of Document.find(upcoming).select('user car docType expiryDate').lean().cursor()) {
    const key = { user: doc.user, document: doc._id, kind: 'expiry' };
    const reminder = await Reminder.findOneAndUpdate(key, {
      $setOnInsert: { car: doc.car, title: doc.docType + ' renewal', dueDate: doc.expiryDate },
    }, { upsert: true, returnDocument: 'after' });
    if ([30, 15, 7, 1].includes(daysLeft(doc.expiryDate, date))) await notify(reminder, date, deliver);
  }

  if (deliver) {
    const pending = { kind: 'manual', isRead: false, emailSent: false, dueDate: { $lte: date } };
    for await (const reminder of Reminder.find(pending).cursor()) {
      await notify(reminder, date, deliver);
    }
  }
}

export default function startCronJobs() {
  const deliver = process.env.SMTP_USER && process.env.SMTP_PASS ? sendEmail : null;
  return cron.schedule('0 9 * * *', async () => {
    try {
      await checkReminders(today(), deliver);
    } catch (error) {
      console.error('Daily reminder check failed:', error.name);
    }
  }, { timezone: 'Asia/Kolkata', noOverlap: true });
}
