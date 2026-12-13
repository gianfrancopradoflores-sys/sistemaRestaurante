require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const connectDB = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const orderRoutes = require("./routes/orderRoutes");
const configureSockets = require("./sockets/socket");

const app = express();
const server = http.createServer(app);

const io = new Server(server);
configureSockets(io);

app.use(express.json());
app.use(express.static("public"));
app.get("/", (req, res) => {res.redirect("/login.html");});

app.use("/api", authRoutes);
app.use("/api/orders", orderRoutes(io));


// INICIAR SERVIDOR DESPUÉS DE CONECTAR A MONGODB
const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        await connectDB();

        server.listen(PORT, () => {
            console.log(
                `Servidor funcionando en el puerto ${PORT}`
            );
        });

    } catch (error) {
        console.error("No se pudo iniciar el servidor.");
        process.exit(1);
    }
}

startServer();
