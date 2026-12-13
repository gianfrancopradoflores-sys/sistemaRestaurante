const mongoose = require("mongoose");

async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Atlas conectado correctamente");

    } catch (error) {
        console.error("Error al conectar con MongoDB:", error.message);
        throw error;
    }
}

module.exports = connectDB;
