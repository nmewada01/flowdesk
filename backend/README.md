## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Email delivery

Comment and activity notifications are written to the existing database outbox
in the same transaction as the event. The worker sends queued messages through
Sendliberty's HTTPS API; if Sendliberty is not configured, messages remain
queued and the event still completes. Password-reset emails use the same
provider transport directly.

Configure these backend environment variables to enable delivery:

```env
SENDLIBERTY_API_KEY=your_sendliberty_api_key
EMAIL_FROM=your-connected-gmail@gmail.com
APP_BASE_URL=https://flowdesk.example.com
APPLICATION_NAME=FlowDesk
```

Create the API key in Sendliberty and keep it only in the backend environment
(for example, Render), never in Angular or Cloudflare frontend configuration.
`EMAIL_FROM` must use the Gmail address connected to Sendliberty; a display name
is optional (for example, `"FlowDesk" <your-connected-gmail@gmail.com>`). A
custom domain is not required for a connected Gmail account.
Failed temporary deliveries retry with exponential backoff up to ten attempts;
permanent authentication and validation errors are stopped for manual
investigation.

Sendliberty's current documentation lists Free-plan limits of 200 emails/day
for a personal Gmail account, 1,000/day for Google Workspace, and 30 API
requests/minute per API key. Successful API responses mean Gmail accepted the
message, not that it reached the inbox.

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
