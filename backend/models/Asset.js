const mongoose = require('mongoose');
const { PLANTS } = require('../utils/assetQuery');

const AssetSchema = new mongoose.Schema({
    assetTagNumber: { type: String, required: true, unique: true },
    serialNumber: { type: String },
    deviceType: { type: String }, // Laptop, Desktop, Server, Monitor, etc.
    make: { type: String },
    softwareCategory: { type: String },
    model: { type: String },
    processor: { type: String },
    generation: { type: String },
    ram: { type: String },
    storage: { type: String },
    os: { type: String },
    macAddress: { type: String },
    // Only two buckets, so SNEH + Rental always adds up to the total asset count.
    // Older rows (saved under the previous company name, 'Owned' or blank) are read as SNEH by
    // ownershipFilter(), and server.js renames them to 'SNEH' once at start-up.
    // The setter folds any older value (e.g. 'VPEL' from a page still open in an old tab) into SNEH.
    ownership: { type: String, enum: ['SNEH', 'Rental'], default: 'SNEH',
      set: (v) => (/rent/i.test(String(v || '')) ? 'Rental' : 'SNEH') },
    // Plant / site where the asset is kept (one of PLANTS in utils/assetQuery.js; '' = not set yet)
    plant: {
      type: String,
      enum: { values: PLANTS.concat(['']), message: 'Plant must be one of: ' + PLANTS.join(', ') + '.' },
      default: ''
    },
    vendorName: { type: String }, // Shown everywhere as "Manager Name" (was Vendor Name)
    // Rent for a Rental asset, typed in by hand (Add Asset on the Rental tab, the Rental card
    // pop-ups, Edit, or the "Rental Charges" Excel column). Plain amount in rupees; empty = not set.
    // SNEH assets never carry one (routes/assets.js clears it when ownership is SNEH).
    rentalCharges: { type: Number, min: [0, 'Rental Charges cannot be negative.'], default: null },
    purchaseDate: { type: Date },
    warrantyEndDate: { type: Date },
    status: { 
        type: String, 
        enum: ['In Stock', 'In Use', 'Under Repair', 'Lost', 'Damaged', 'Returned', 'Scrapped'],
        default: 'In Stock'
    },
    assignedToName: { type: String, default: '' },
    employeeId: { type: String, default: '' },
    assignedBy: { type: String, default: '' },
    remark: { type: String }
}, { timestamps: true });

// Add performance indexes
AssetSchema.index({ status: 1 });
AssetSchema.index({ deviceType: 1 });
AssetSchema.index({ ownership: 1 });
AssetSchema.index({ assignedToName: 1 });
AssetSchema.index({ employeeId: 1 });
AssetSchema.index({ serialNumber: 1 });
// List screens: newest first, paged (_id keeps the order stable between pages)
AssetSchema.index({ createdAt: -1, _id: -1 });
// Dashboard "recent activity"
AssetSchema.index({ updatedAt: -1 });
// Warranty tracker: expired / expiring / active counts and filters
AssetSchema.index({ warrantyEndDate: 1 });
// Dashboard + KPI cards: status counts inside an ownership scope
AssetSchema.index({ ownership: 1, status: 1 });
// Plant filter on every list screen
AssetSchema.index({ plant: 1 });
// Rental card pop-ups: sort by Rental Charges (low-high / high-low) inside the Rental scope
AssetSchema.index({ ownership: 1, rentalCharges: 1 });

module.exports = mongoose.model('Asset', AssetSchema);
