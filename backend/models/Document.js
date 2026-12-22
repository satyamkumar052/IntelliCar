import { daysLeft } from '../utils/dates.js';
import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true },
        docType: {
            type: String,
            required: true,
            enum: [
                "RC",
                "Insurance",
                "PUC",
                "License",
                "RoadTax",
                "Challan",
                "PurchaseInvoice",
                "ServiceRecord",
                "Warranty",
                "Other",
            ],
        },
        // Legacy records point to a private file on disk. New uploads live with their metadata.
        fileUrl: String,
        fileData: { type: Buffer, select: false, required() { return !this.fileUrl; } },
        mimeType: {
            type: String,
            enum: ["image/jpeg", "image/png", "application/pdf"],
            required() { return !this.fileUrl; },
        },
        issueDate: { type: Date },
        expiryDate: { type: Date, default: null },
        status: {
            type: String,
            enum: ["valid", "expiring_soon", "expired", "unknown"],
            default: "unknown",
        },
        extractedText: { type: String }, // from OCR
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    },
);

documentSchema.virtual("daysUntilExpiry").get(function () {
    return daysLeft(this.expiryDate);
});

documentSchema.index({ user: 1, car: 1 });
documentSchema.index({ expiryDate: 1 }); // For cron jobs seeking expiring docs

export default mongoose.model("Document", documentSchema);
