import app from './lib/express-app';

const port = Number(process.env.PORT) || 4000;

app.listen(port, () => {
  console.log(`OiK Express API listening on port ${port}`);
});
