import Layout from '../components/Layout'
import NtpPacket from '../components/NtpPacket'
import { Title } from '../components/Title'

const title = 'NTP パケットの中身と、それを運ぶ UDP / IP / Ethernet'

const NtpPacketPage = () => {
  return (
    <Layout title={title}>
      <Title>{title}</Title>
      <NtpPacket />
    </Layout>
  )
}

export default NtpPacketPage
