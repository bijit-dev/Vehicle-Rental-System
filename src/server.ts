import app from "./app";
import config from "./config";
import initDB from "./config/db";

const startServer = async () => {
    await initDB();

    // On Vercel the exported app is used as a serverless function,
    // so there is no need to listen on a port.
    if (!process.env.VERCEL) {
        app.listen(config.port, () => {
            console.log(`Vehicle Rental System listening on port ${config.port}`);
        });
    }
};

startServer().catch((error) => {
    console.error("Failed to start server:", error);
    if (!process.env.VERCEL) {
        process.exit(1);
    }
});

export default app;
