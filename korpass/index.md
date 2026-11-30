---
layout: default
title: KorPass — Privacy Policy
---


# KorPass — Privacy Policy

**Last updated:** 2026-11-30

Languages: [English](#english) · [日本語](#japanese) · [한국어](#korean)

---

<a id="english"></a>

## English

### TL;DR

KorPass has **no accounts, no analytics, no ads, and no servers of its own**. The developer
collects nothing. However, a VPN necessarily sends your traffic to third parties: your
connection goes through **volunteer-run VPN Gate relay servers**, which **keep connection
logs**. Please read section 4 before using the app.

### 1. Information the developer collects

**None.** KorPass sends no personal information, usage data, telemetry, crash reports, or
analytics to the developer. There is no sign-in and no account.

### 2. Information stored on your device

| Stored | Why |
|---|---|
| Settings (theme, server priority, Korean DNS, disconnect-on-close) | To remember your choices |
| The selected server's host name and port, and the public VPN Gate login (`vpn` / `vpn`) | Handed to the built-in VPN engine for the current connection |
| Widget state (on/off, server name) | To draw the home-screen widget |

- Stored only on your device and never sent to the developer.
- Cloud and device-to-device backup are disabled (`allowBackup="false"`).
- The connection log shown in Settings lives in memory only and is gone when the app
  closes; you can also clear it with "로그 지우기".
- Uninstalling the app or clearing its data removes everything above.

### 3. Network connections the app makes

| Destination | When | What it receives |
|---|---|---|
| `www.vpngate.net` | When the server list is loaded or refreshed | A normal HTTPS request from your IP address |
| `api.ipify.org` | To show "현재 내 IP" before and after connecting | A normal HTTPS request (it sees the IP address you are using at that moment) |
| VPN Gate relay servers (`*.opengw.net`) | While connected | Your internet traffic (see section 4) |
| KT `168.126.63.1` / LG U+ `164.124.101.2` DNS | While connected, only if "한국 DNS 강제 사용" is on | The domain names you look up |

Before connecting, the app also opens a brief TCP connection to a few candidate servers to
check which ones are online. No data is sent in these checks.

### 4. VPN Gate and its logs (important)

KorPass is an independent client for the [VPN Gate](https://www.vpngate.net/) academic
project (University of Tsukuba). The relay servers are run by volunteers, not by the
developer of KorPass.

- According to VPN Gate's [anti-abuse policy](https://www.vpngate.net/en/about_abuse.aspx),
  each relay server keeps **connection logs for three months or longer** and
  **packet logs (TCP/IP headers) for at least two weeks**, and these may be disclosed to
  authorities with proper legal process.
- The VPN tunnel is encrypted between your device and the relay server (SSTP over TLS,
  verified with the server's certificate). After the relay server, your traffic travels on
  the internet as usual, so websites you visit see the relay server's IP address.
- **Do not use KorPass for anything you would not want logged by a third party.** It is
  meant for accessing Korean services from abroad, not for anonymity.

### 5. Permissions and why they are required

| Permission | Why |
|---|---|
| VPN (`BIND_VPN_SERVICE`, with your consent) | To create the VPN connection. Android shows its own consent dialog the first time. |
| `INTERNET` | To download the server list and carry VPN traffic |
| `ACCESS_NETWORK_STATE` | To tell whether your own network is down (so a server is not wrongly marked as failed) |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` | To keep the connection status notification while connecting/connected |
| `POST_NOTIFICATIONS` | To show the connection status and the "연결 해제" button. Optional. |

The app does **not** read your contacts, location, files, or the contents of other apps.

### 6. Third-party code

- Open SSTP Client (MIT License) — the built-in SSTP engine, included as source code.
- AndroidX / Jetpack, Dagger Hilt, Kotlin coroutines, Ktor (Apache 2.0).

None of these include analytics, ads, or crash reporting.

### 7. Children's privacy

KorPass is not directed at children under 13.

### 8. Changes to this policy

Updates are reflected by changing the "Last updated" date at the top of this page.

### 9. Contact

[contact@13each.com](mailto:contact@13each.com)

---

<a id="japanese"></a>

## 日本語

### 要約

KorPass には**アカウント・解析・広告・独自サーバーがありません**。開発者は何も集めません。
ただし VPN の仕組み上、通信は第三者を通ります。接続先は**ボランティアが運営する VPN Gate
の中継サーバー**で、そこでは**接続記録が保存されます**。ご利用前に 4 をお読みください。

### 1. 開発者が集める情報

**ありません。** 個人情報・利用状況・クラッシュ情報などを開発者に送ることはありません。
ログインもアカウントもありません。

### 2. 端末内に保存される情報

| 保存するもの | 目的 |
|---|---|
| 設定(テーマ、サーバーの優先順、韓国 DNS、アプリ終了時の切断) | 選んだ設定を覚えるため |
| 選んだサーバーのホスト名とポート、VPN Gate 共通のログイン情報(`vpn` / `vpn`) | 接続のために内蔵 VPN エンジンへ渡すため |
| ウィジェットの状態(オン・オフ、サーバー名) | ウィジェットの表示のため |

- 端末の中だけに保存し、開発者には送りません。
- クラウドや端末間のバックアップは無効です(`allowBackup="false"`)。
- 設定画面の接続ログはメモリ上だけにあり、アプリを閉じると消えます。
- アプリの削除、またはデータの消去で上記はすべて消えます。

### 3. アプリが行う通信

| 接続先 | タイミング | 相手に伝わるもの |
|---|---|---|
| `www.vpngate.net` | サーバー一覧の読み込み・更新時 | 通常の HTTPS 通信(IP アドレス) |
| `api.ipify.org` | 接続の前後に「現在の IP」を表示するため | 通常の HTTPS 通信(その時点の IP アドレス) |
| VPN Gate の中継サーバー(`*.opengw.net`) | 接続中 | インターネット通信(4 を参照) |
| KT `168.126.63.1` / LG U+ `164.124.101.2` の DNS | 接続中、「韓国 DNS」がオンのときだけ | 調べたドメイン名 |

接続の前に、いくつかのサーバーが動いているかを短い TCP 接続で確かめます。この確認で
データは送りません。

### 4. VPN Gate とその記録(重要)

KorPass は、筑波大学の研究プロジェクト [VPN Gate](https://www.vpngate.net/) に
つなぐための、開発者が独自に作ったアプリです。中継サーバーはボランティアが運営しており、
KorPass の開発者が運営しているものではありません。

- VPN Gate の[方針](https://www.vpngate.net/ja/about_abuse.aspx)によると、各中継
  サーバーは**接続記録を 3 か月以上**、**パケットの記録(TCP/IP ヘッダー)を 2 週間以上**
  保存し、正式な手続きがあれば公的機関に開示されることがあります。
- 端末と中継サーバーの間は暗号化されます(SSTP over TLS、サーバー証明書を確認)。
  中継サーバーから先は通常のインターネットと同じで、相手のサイトには中継サーバーの
  IP アドレスが見えます。
- **第三者に記録されて困る用途には使わないでください。** 海外から韓国のサービスを
  使うためのアプリで、匿名化のためのものではありません。

### 5. 権限とその理由

| 権限 | 理由 |
|---|---|
| VPN(`BIND_VPN_SERVICE`、ご本人の同意が必要) | VPN 接続を作るため。初回に Android の確認画面が出ます。 |
| `INTERNET` | サーバー一覧の取得と VPN 通信のため |
| `ACCESS_NETWORK_STATE` | 端末側のネットワークが切れているかを見分けるため |
| `FOREGROUND_SERVICE`、`FOREGROUND_SERVICE_SPECIAL_USE` | 接続中に状態の通知を出し続けるため |
| `POST_NOTIFICATIONS` | 接続状態と「切断」ボタンを通知に出すため(任意) |

連絡先・位置情報・ファイル・ほかのアプリの内容は**読みません**。

### 6. 第三者のコード

- Open SSTP Client(MIT ライセンス)— 内蔵の SSTP エンジン
- AndroidX / Jetpack、Dagger Hilt、Kotlin coroutines、Ktor(Apache 2.0)

解析・広告・クラッシュレポートの機能は含みません。

### 7. 子どものプライバシー

13 歳未満の子どもを対象としていません。

### 8. 本方針の変更

更新はページ上部の「Last updated」の日付で示します。

### 9. お問い合わせ

[contact@13each.com](mailto:contact@13each.com)

---

<a id="korean"></a>

## 한국어

### 요약

KorPass에는 **계정·분석·광고·자체 서버가 없습니다.** 개발자는 아무것도 수집하지 않습니다.
다만 VPN의 특성상 통신은 제3자를 거칩니다. 연결되는 곳은 **자원봉사자가 운영하는 VPN Gate
중계 서버**이며, 그곳에는 **접속 기록이 보관됩니다.** 사용 전에 4번을 꼭 읽어 주세요.

### 1. 개발자가 수집하는 정보

**없습니다.** 개인정보·사용 기록·크래시 정보 등을 개발자에게 보내지 않습니다.
로그인과 계정도 없습니다.

### 2. 기기에 저장되는 정보

| 저장 항목 | 목적 |
|---|---|
| 설정(테마, 서버 우선순위, 한국 DNS, 앱 종료 시 연결 해제) | 선택한 설정을 기억하기 위해 |
| 선택한 서버의 호스트 이름과 포트, VPN Gate 공용 로그인 정보(`vpn` / `vpn`) | 연결할 때 내장 VPN 엔진에 넘기기 위해 |
| 위젯 상태(켜짐·꺼짐, 서버 이름) | 홈 화면 위젯을 표시하기 위해 |

- 기기 안에만 저장되며 개발자에게 전송되지 않습니다.
- 클라우드 및 기기 간 백업은 꺼져 있습니다(`allowBackup="false"`).
- 설정 화면의 연결 로그는 메모리에만 있으며 앱을 닫으면 사라집니다. "로그 지우기"로
  직접 지울 수도 있습니다.
- 앱을 삭제하거나 앱 데이터를 지우면 위 내용이 모두 삭제됩니다.

### 3. 앱이 하는 통신

| 연결 대상 | 시점 | 상대방이 받는 것 |
|---|---|---|
| `www.vpngate.net` | 서버 목록을 불러오거나 새로 고칠 때 | 일반적인 HTTPS 요청(IP 주소) |
| `api.ipify.org` | 연결 전후 "현재 내 IP"를 보여 주기 위해 | 일반적인 HTTPS 요청(그 시점의 IP 주소) |
| VPN Gate 중계 서버(`*.opengw.net`) | 연결 중 | 인터넷 통신(4번 참조) |
| KT `168.126.63.1` / LG U+ `164.124.101.2` DNS | 연결 중, "한국 DNS 강제 사용"이 켜져 있을 때만 | 조회한 도메인 이름 |

연결하기 전에 몇몇 서버가 켜져 있는지 짧은 TCP 연결로 확인합니다. 이 확인에서는
데이터를 보내지 않습니다.

### 4. VPN Gate와 접속 기록(중요)

KorPass는 쓰쿠바 대학의 학술 프로젝트인 [VPN Gate](https://www.vpngate.net/)에 접속하기
위해 개발자가 독립적으로 만든 앱입니다. 중계 서버는 자원봉사자가 운영하며, KorPass
개발자가 운영하는 것이 아닙니다.

- VPN Gate의 [악용 방지 정책](https://www.vpngate.net/en/about_abuse.aspx)에 따르면 각
  중계 서버는 **접속 기록을 3개월 이상**, **패킷 기록(TCP/IP 헤더)을 2주 이상** 보관하며,
  정식 법적 절차가 있으면 수사기관에 제공될 수 있습니다.
- 기기와 중계 서버 사이는 암호화됩니다(SSTP over TLS, 서버 인증서 확인). 중계 서버 이후는
  일반 인터넷과 같으며, 방문하는 사이트에는 중계 서버의 IP 주소가 보입니다.
- **제3자에게 기록되면 곤란한 용도로는 사용하지 마세요.** 해외에서 한국 서비스를 이용하기
  위한 앱이며, 익명성을 위한 도구가 아닙니다.

### 5. 권한과 필요한 이유

| 권한 | 이유 |
|---|---|
| VPN(`BIND_VPN_SERVICE`, 사용자 동의 필요) | VPN 연결을 만들기 위해. 처음에 Android의 확인 화면이 나옵니다. |
| `INTERNET` | 서버 목록을 받고 VPN 통신을 하기 위해 |
| `ACCESS_NETWORK_STATE` | 기기 쪽 네트워크가 끊겼는지 구분하기 위해(서버를 잘못 실패 처리하지 않도록) |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` | 연결 중 상태 알림을 유지하기 위해 |
| `POST_NOTIFICATIONS` | 연결 상태와 "연결 해제" 버튼을 알림에 표시하기 위해(선택) |

연락처·위치·파일·다른 앱의 내용은 **읽지 않습니다.**

### 6. 제3자 코드

- Open SSTP Client(MIT 라이선스) — 내장 SSTP 엔진
- AndroidX / Jetpack, Dagger Hilt, Kotlin coroutines, Ktor(Apache 2.0)

분석·광고·크래시 리포트 기능은 포함하지 않습니다.

### 7. 아동의 개인정보

13세 미만 아동을 대상으로 하지 않습니다.

### 8. 본 방침의 변경

갱신은 페이지 상단의 "Last updated" 날짜로 표시합니다.

### 9. 문의

[contact@13each.com](mailto:contact@13each.com)

