const express = require('express');
const path = require('path');
const { context, basicAuth } = require('./middleware/context');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(basicAuth);
app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));
app.use(express.urlencoded({ extended: true, limit: '8mb', parameterLimit: 10000 }));
app.use(context);
app.use(require('./routes'));

app.use((req, res) => res.status(404).page('notfound', { title: 'No encontrado', section: '' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return;
  res.status(500).send('Error interno. Revisa los registros del servidor.');
});

module.exports = app;
