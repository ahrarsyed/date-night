import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => ({
  plugins: [{
    name: 'local-invitation-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
      server.middlewares.use('/api/invitation', async (req, res) => {
        try {
          let body = '';
          for await (const chunk of req) { body += chunk; if (body.length > 4096) { res.statusCode = 413; res.end(); return; } }
          const {default: handler} = await server.ssrLoadModule('/api/invitation.ts');
          await handler(Object.assign(req, {body}), res);
        } catch { res.statusCode = 500; res.end('Server error'); }
      });
    }
  }]
}));
