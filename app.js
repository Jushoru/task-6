export default (express, bodyParser, createReadStream, crypto, http, CORS, writeFileSync, mongoose) => {
  const app = express();
  const login = 'lampenkopf';
  const file = import.meta.url.substring(process.platform === 'win32' ? 8 : 7);
  const dir = file.substring(0, file.lastIndexOf('/'));

  app.set('views', dir);
  app.set('view engine', 'pug');
  app.set('view cache', false);

  app.use((req, res, next) => {
    res.set(CORS);
    next();
  });

  app.use('/wordpress', (req, res) => {
    const target = http.request(
      process.env.WP_URL + req.originalUrl,
      { method: req.method, agent: false, headers: { ...req.headers, connection: 'keep-alive', 'x-forwarded-proto': 'https' } },
      (response) => {
        res.writeHead(response.statusCode, { ...response.headers, ...CORS });
        response.on('error', () => res.end());
        response.pipe(res);
      }
    );
    target.on('error', (error) => {
      if (res.headersSent) {
        res.end();
      } else {
        res.status(502).type('text/plain').send(error.message);
      }
    });
    req.pipe(target);
  });

  app.use(bodyParser.urlencoded({ extended: false }));
  app.use(bodyParser.json());

  app.get('/login/', (req, res) => {
    res.type('text/plain').send(login);
  });

  app.get('/code/', (req, res) => {
    res.type('text/plain');
    createReadStream(file).pipe(res);
  });

  app.get('/sha1/:input/', (req, res) => {
    res.send(crypto.createHash('sha1').update(req.params.input).digest('hex'));
  });

  const proxy = (req, res) => {
    const addr = req.body?.addr || req.query.addr;
    http
      .get(addr, (response) => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          data += chunk;
        });
        response.on('end', () => {
          res.type('text/plain').send(data);
        });
      })
      .on('error', (error) => {
        res.status(500).type('text/plain').send(error.message);
      });
  };

  app.get('/req/', proxy);
  app.post('/req/', proxy);

  app.post('/insert/', async (req, res) => {
    const { login, password, URL } = req.body ?? {};
    let connection;
    try {
      connection = mongoose.createConnection(URL, { useNewUrlParser: true, useUnifiedTopology: true });
      await connection;
      const User = connection.model('User', new mongoose.Schema({ login: String, password: String }), 'users');
      const user = await User.create({ login, password });
      res.json(user);
    } catch (error) {
      res.status(500).type('text/plain').send(error.message);
    } finally {
      connection?.close();
    }
  });

  app.post('/render/', async (req, res) => {
    try {
      const response = await fetch(req.query.addr);
      writeFileSync(`${dir}/render.pug`, await response.text());
      res.render('render', { login, random2: req.body?.random2, random3: req.body?.random3 });
    } catch (error) {
      res.status(500).type('text/plain').send(error.message);
    }
  });

  app.all(/.*/, (req, res) => {
    res.type('text/plain').send(login);
  });

  return app;
};
