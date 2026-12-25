import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang='en'>
      <Head>
        {/* <title>AI Enabled Assistant</title> */}
        <meta name='color-scheme' content='dark'></meta>
        <meta name='theme-color' content='#0f1122' />
        <link rel='icon' href='/favicon.ico' sizes='48x48' />
        <link rel='icon' href='/icon.svg' type='image/svg+xml' sizes='any' />
        <link rel='apple-touch-icon' href='/apple-touch-icon.png' />
        <link rel='manifest' href='/manifest.json' />
        <link
          rel='preload'
          href='/fonts/atkinson-hyperlegible-next-latin.woff2'
          as='font'
          type='font/woff2'
          crossOrigin='anonymous'
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
