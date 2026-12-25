import { makeRouteHandler } from '@keystatic/next/route-handler'
import config from '../../../../keystatic.config'

export const { POST, GET } = makeRouteHandler({
  config,
  clientId: process.env.KEYSTATIC_GITHUB_CLIENT_ID?.trim(),
  clientSecret: process.env.KEYSTATIC_GITHUB_CLIENT_SECRET?.trim(),
  secret: process.env.KEYSTATIC_SECRET?.trim(),
})
