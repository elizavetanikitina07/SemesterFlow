import { buildApp } from './app.js'

async function closeApp(app) {
  try {
    await app.close()
  } catch {
    app.log.error('Failed to close the application')
    process.exitCode = 1
  }
}

let app
try {
  app = buildApp()
  await app.listen({ port: 3000, host: '127.0.0.1' })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      void closeApp(app)
    })
  }
} catch (error) {
  if (app) {
    app.log.error(error.code ?? 'Failed to start the HTTP server')
    await closeApp(app)
  } else {
    console.error('Failed to initialize the application. Check the backend configuration.')
  }
  process.exitCode = 1
}
