import dynamic from 'next/dynamic'
import Layout from '../components/Layout'

const RatioCropper = dynamic(() => import('../components/RatioCropper'), {
  ssr: false,
})

const title = '比率クロップ'

// エディタを画面いっぱいに使うため Title 見出しは置かない
const RatioCropperPage = () => {
  return (
    <Layout title={title} fullWidth>
      <RatioCropper />
    </Layout>
  )
}

export default RatioCropperPage
