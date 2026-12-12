const app = require('./src/app');
const { PORT, DATA_FILE } = require('./src/config');
require('./src/db/store').load();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Gestor Pro escuchando en http://localhost:${PORT}  (datos: ${DATA_FILE})`);
});
