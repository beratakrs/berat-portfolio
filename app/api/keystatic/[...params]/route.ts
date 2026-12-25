import { makeRouteHandler } from '@keystatic/next/route-handler'
import config from '../../../../keystatic.config'

const clientId = process.env.KEYSTATIC_GITHUB_CLIENT_ID?.trim()
const clientSecret = process.env.KEYSTATIC_GITHUB_CLIENT_SECRET?.trim()
const secret = process.env.KEYSTATIC_SECRET?.trim()

const handlers = makeRouteHandler({
  config,
  clientId,
  clientSecret,
  secret,
})

export const POST = handlers.POST

export async function GET(request: Request) {
  const response = await handlers.GET(request)
  const url = new URL(request.url)

  if (
    response.status === 401 &&
    url.pathname.endsWith('/github/oauth/callback')
  ) {
    let githubCredentialCheck = 'unknown'
    if (clientId && clientSecret) {
      try {
        const checkUrl = new URL('https://github.com/login/oauth/access_token')
        checkUrl.searchParams.set('client_id', clientId)
        checkUrl.searchParams.set('client_secret', clientSecret)
        checkUrl.searchParams.set('code', 'diagnostic_check_only')
        const checkRes = await fetch(checkUrl, {
          method: 'POST',
          headers: { Accept: 'application/json' },
        })
        const checkData = (await checkRes.json()) as {
          error?: string
          error_description?: string
        }
        githubCredentialCheck = `${checkData.error ?? 'ok'}: ${checkData.error_description ?? ''}`
      } catch (e) {
        githubCredentialCheck = `fetch_error: ${String(e)}`
      }
    }

    return Response.json(
      {
        error: 'Keystatic Authorization failed (Diagnostik)',
        clientId: clientId ?? null,
        clientSecretLength: clientSecret?.length ?? 0,
        secretLength: secret?.length ?? 0,
        repo: process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_REPO ?? null,
        storageKind: config.storage.kind,
        githubCredentialCheck,
      },
      { status: 401 }
    )
  }

  return response
}
