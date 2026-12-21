import Payment from '../models/Payment.js';
import Car from '../models/Car.js';

// @desc    Get all payments for a user (with optional type filter)
// @route   GET /api/payments
// @access  Private
const getPayments = async (req, res, next) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.type) filter.paymentType = req.query.type;
    if (req.query.status) filter.status = req.query.status;

    const payments = await Payment.find(filter)
                                  .populate('car', 'brand model year registrationNumber')
                                  .sort({ date: -1 });
    res.json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payment stats / summary for a user
// @route   GET /api/payments/stats
// @access  Private
const getPaymentStats = async (req, res, next) => {
  try {
    const now = new Date(Date.now() + 330 * 60000);
    const boundary = offset => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1) - 330 * 60000);
    const paid = { $eq: ['$status', 'completed'] };
    const paise = { $round: [{ $multiply: ['$amount', 100] }, 0] };
    const groups = await Payment.aggregate([
      { $match: { user: req.user._id } },
      { $group: {
        _id: '$paymentType', count: { $sum: 1 },
        total: { $sum: { $cond: [paid, paise, 0] } },
        month: { $sum: { $cond: [{ $and: [paid, { $gte: ['$date', boundary(0)] }, { $lt: ['$date', boundary(1)] }] }, paise, 0] } },
      } },
    ]);
    const sum = key => groups.reduce((total, row) => total + row[key], 0);
    const byType = Object.fromEntries(Payment.schema.path('paymentType').enumValues.map(type => [type, 0]));
    for (const row of groups) byType[row._id] = row.total / 100;
    res.json({ success: true, data: { byType, totalSpent: sum('total') / 100, monthlySpent: sum('month') / 100, count: sum('count') } });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a payment record
// @route   POST /api/payments
// @access  Private
const addPayment = async (req, res, next) => {
  try {
    const { carId, amount, currency, paymentType, status, transactionId, note, date } = req.body;

    if (!['string', 'number'].includes(typeof amount) || !/^\d{1,10}(?:\.\d{1,2})?$/.test(String(amount)) ||
        Number(amount) <= 0 || (currency && currency !== 'INR') || (date && !Number.isFinite(Date.parse(date)))) {
      return res.status(400).json({ message: 'Enter a positive INR amount with up to two decimal places and a valid date.' });
    }
    if (carId) {
      const car = await Car.findById(carId);
      if (!car || car.user.toString() !== req.user._id.toString()) {
        return res.status(401).json({ success: false, message: 'Not authorized for this car' });
      }
    }

    const payment = await Payment.create({
      user: req.user._id,
      car: carId || null,
      amount: parseFloat(amount),
      currency: currency || 'INR',
      paymentType,
      status: status || 'completed',
      transactionId: transactionId || `TXN-${Date.now()}`,
      note: note || '',
      date: date ? new Date(date) : new Date()
    });

    const populated = await payment.populate('car', 'brand model year registrationNumber');
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a payment record
// @route   DELETE /api/payments/:id
// @access  Private
const deletePayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
    if (payment.user.toString() !== req.user._id.toString()) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }
    await payment.deleteOne();
    res.json({ success: true, message: 'Payment deleted' });
  } catch (error) {
    next(error);
  }
};

export { getPayments, getPaymentStats, addPayment, deletePayment };
