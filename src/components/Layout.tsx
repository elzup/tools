import { Container } from '@mui/material'
import Head from 'next/head'
import { useRouter } from 'next/router'
import styled from 'styled-components'
import { PAGE_META, SITE_ORIGIN } from '../data/pageMeta'
import { SITE_NAME, SITE_TAGLINE } from '../data/sites'
import { ConfigProvider } from '../store'
import type { WithChild } from '../types'
import Footer, { type FooterMode } from './Footer'
import Header from './Header'

type Props = {
  title?: string
  fullWidth?: boolean
  top?: boolean
  footer?: FooterMode
  // 横padding を最小化する (スクショ等で横幅を最大に使いたいページ用)
  flush?: boolean
}

const Layout = ({
  children,
  currentPath,
  title = SITE_TAGLINE,
  fullWidth = false,
  top = false,
  footer,
  flush = false,
}: WithChild<Props & { currentPath: string }>) => {
  const contentsBody = <>{children}</>
  // docs/site-chrome.md 4 章: トップは full、その他は minimal
  const footerMode: FooterMode =
    footer ?? (currentPath === '/' ? 'full' : 'minimal')

  return (
    <Wrap data-test={`page-${currentPath.replace(/\//g, '')}`}>
      <Head>
        <title>{title}</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="initial-scale=1.0, width=device-width" />
        {pageMetaTags(title, currentPath)}
      </Head>

      <Header currentPath={currentPath} />

      <Main $flush={flush} style={top ? {} : { minHeight: '100vh' }}>
        <ConfigProvider>
          {fullWidth ? (
            contentsBody
          ) : (
            <Container maxWidth="lg" sx={{ px: { xs: 0, sm: 2, md: 3 } }}>
              {contentsBody}
            </Container>
          )}
        </ConfigProvider>
      </Main>

      <Footer currentPath={currentPath} mode={footerMode} />
    </Wrap>
  )
}

// next/head は同じ key の tag を後勝ちで 1 つにする。ページ側で同じ key を書けば上書きできる (pikbl-memo 等)。
// next/head の子は直接の要素である必要があるので、コンポーネントではなく配列を返す関数で展開する
const pageMetaTags = (title: string, currentPath: string) => {
  const meta = PAGE_META[currentPath]
  const description = meta?.description ?? SITE_TAGLINE
  const url = `${SITE_ORIGIN}${currentPath}`
  return [
    <meta key="description" name="description" content={description} />,
    meta && (
      <meta key="keywords" name="keywords" content={meta.tags.join(',')} />
    ),
    <link key="canonical" rel="canonical" href={url} />,
    <meta key="og:type" property="og:type" content="website" />,
    <meta key="og:site_name" property="og:site_name" content={SITE_NAME} />,
    <meta key="og:title" property="og:title" content={title} />,
    <meta
      key="og:description"
      property="og:description"
      content={description}
    />,
    <meta key="og:url" property="og:url" content={url} />,
    <meta key="twitter:card" name="twitter:card" content="summary" />,
  ]
}

const Wrap = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
`

// 横 padding は MUI Container の gutter と二重にかかって片側 32px (画面の 8%)
// を食っていた。gutter 側を 0 にして、こちらだけを本文の余白として残す
const Main = styled.main<{ $flush?: boolean }>`
  flex: 1;
  padding: ${({ $flush }) => ($flush ? '1rem 2px' : '1.5rem 1rem')};

  @media (min-width: 600px) {
    padding: ${({ $flush }) => ($flush ? '1.25rem 6px' : '2rem 12px')};
  }

  @media (min-width: 900px) {
    padding: ${({ $flush }) => ($flush ? '1.5rem 8px' : '2.5rem 24px')};
  }
`

function LayoutRouter(props: WithChild<Props>) {
  const { pathname } = useRouter()

  return <Layout {...props} currentPath={pathname} />
}

export default LayoutRouter
