import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  phone: { type: String, maxlength: 30 },
  address: { type: String, maxlength: 500 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  sessionVersion: { type: Number, default: 0 },
}, { timestamps: true, optimisticConcurrency: true });

userSchema.index({ email: 1 }, { name: 'email_case_insensitive', collation: { locale: 'en', strength: 2 } });
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.sessionVersion += 1;
});
userSchema.methods.matchPassword = function (password) {
  return typeof password === 'string' && password.length > 0 && bcrypt.compare(password, this.password);
};

export default mongoose.model('User', userSchema);
