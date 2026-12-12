const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
    table: {
        type: Number,
        required: true
    },
    items: [{
        name: String,
        quantity: Number
    }],
    waiter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    assignedCooker: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    status: {
        type: String,
        enum: [
            "Pendiente",
            "En preparación",
            "Listo para servir"
        ],
        default: "Pendiente"
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("Order", orderSchema);
