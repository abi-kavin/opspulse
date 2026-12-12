require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const { startScheduler } = require('./jobs/scheduler');

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Database connected');
    app.listen(process.env.PORT, () => console.log('Server started'));
    startScheduler();
  })
  .catch((err) => console.log(err));