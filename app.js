export default function (express, bodyParser, createReadStream, crypto, http) {
  const app = express();
  const login = 'lampenkopf';

  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,OPTIONS,DELETE',
      'Access-Control-Allow-Headers': 'ngrok-skip-browser-warning'
    });
    next();
  });

  app.use(bodyParser.urlencoded({ extended: false }));
  app.use(bodyParser.json());

  app.get('/login/', (req, res) => {
    res.send(login);
  });

  app.get('/code/', (req, res) => {
    res.type('text/plain');
    createReadStream(import.meta.url.substring(process.platform === 'win32' ? 8 : 7)).pipe(res);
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

  app.all(/.*/, (req, res) => {
    res.send(login);
  });

  return app;
}
