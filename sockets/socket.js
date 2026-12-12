
const jwt = require("jsonwebtoken");
const User = require("../models/User");

function configureSockets(io) {

    // AUTENTICAR CONEXIONES
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error("No autorizado"));
            }

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );

            const user = await User.findById(decoded.id);

            if (!user || user.role !== decoded.role) {
                return next(new Error("Usuario inválido"));
            }

            socket.user = user;
            next();

        } catch (error) {
            next(new Error("Token inválido"));
        }
    });

    // CONEXIÓN DE CLIENTES
    io.on("connection", (socket) => {

        console.log(`${socket.user.username} conectado`);

        // Sala para todos los cocineros
        if (socket.user.role === "cocinero") {
            socket.join("kitchen");
        }

        // Sala individual para cada mozo
        if (socket.user.role === "mozo") {
            socket.join(`waiter:${socket.user._id}`);
        }

        socket.on("disconnect", () => {
            console.log(`${socket.user.username} desconectado`);
        });
    });
}

module.exports = configureSockets;
