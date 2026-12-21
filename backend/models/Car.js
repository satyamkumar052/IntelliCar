import mongoose from 'mongoose';

const carSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    brand: { type: String, trim: true, maxlength: 60, required: true },
    model: { type: String, trim: true, maxlength: 80, required: true },
    year: {
        type: Number, required: true, min: 1886,
        validate: value => Number.isInteger(value) && value <= new Date().getFullYear() + 1
    },
    registrationNumber: {
        type: String, required: true, trim: true, uppercase: true, unique: true,
        match: /^[A-Z0-9-]{2,30}$/
    },
    fuelType: {
        type: String
    },
    transmission: { 
        type: String 
    },
    mileage: { 
        type: Number 
    },
    color: { 
        type: String 
    }
}, { timestamps: true });

// Indexing for faster queries by user
carSchema.index({ user: 1 });

const Car = mongoose.model('Car', carSchema);

export default Car;
