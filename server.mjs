import { createApp } from "./app.mjs";

const port = Number(process.env.PORT || 3000);
createApp().listen(port, "127.0.0.1", function () {
  console.log(`Сервер запущен на http://127.0.0.1:${this.address().port}`);
});
