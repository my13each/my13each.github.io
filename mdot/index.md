---
layout: default
title: MDot — Privacy Policy
---

# MDot — Privacy Policy

**Last updated:** 2026-11-25

Languages: [English](#english) · [日本語](#japanese) · [한국어](#korean)

---

<a id="english"></a>

## English

### TL;DR

MDot is a Markdown and PDF reader. It **does not collect, sell, or share any personal data**, and **your documents never leave your device**. There are no ads, no analytics, no account and no server. Purchases are handled entirely by Google Play.

### 1. Information we collect

**None.** We (the developer) receive no personal information, document content, usage data, telemetry, crash reports or analytics of any kind.

### 2. Information stored on your device

MDot stores the following in its own private app storage:

| Stored | Why |
|---|---|
| Copies of the documents you open (Markdown and PDF) | MDot keeps its own copy so a document stays readable even if the original file is moved or deleted. |
| Your library: titles, a short text excerpt, file size, where the file came from, when you opened it, favorites, bookmarks, reading position and furigana setting | To show the library and reopen documents where you left off. |
| Unsaved edits (drafts) | So an edit is not lost if the app is closed. |
| Documents you move to the trash | Kept for 30 days so you can restore them, then deleted automatically. |
| Display and read-aloud settings (language, theme, font, font size, speech speed, chosen voices) | To remember your preferences. |
| Whether you own MDot Pro (a copy of your Google Play purchase status) | So Pro keeps working offline. Google Play remains the source of truth. |

You can delete a document from the library and empty the trash at any time, or delete everything by clearing the app's data or uninstalling the app. MDot never changes or deletes your original files.

**Android backup.** Only your display and read-aloud settings are included in Android's standard backup to **your own Google account**. Document copies, the library, drafts, file locations, reading positions and the Pro copy are **excluded** from backup. The backup is operated by Google under your Google account; we cannot access it.

### 3. Network usage

MDot declares the `INTERNET` permission for two purposes only:

- **Images linked from a document.** If a document contains an image on the web, MDot loads it like a browser would, so the image's host can see a request from your device (for example your IP address). You can turn this off in **Settings › Reading › Load images from the web**. Everything else in a document (text, diagrams, math, code) is rendered on the device.
- **Google Play purchases** through the Google Play Billing Library.

MDot does not send your documents, their content or file names anywhere. Links in a document open in your browser only when you tap them.

### 4. Read-aloud

When you use read-aloud, the selected text is passed to the text-to-speech engine installed on your device (for example Google or Samsung). MDot's voice picker lists only voices that work offline. How the engine itself handles text is governed by its provider's policy.

### 5. Permissions and why they are required

| Permission | Why |
|---|---|
| `INTERNET` | Loading images linked from documents (can be turned off) and Google Play purchases. |
| `ACCESS_NETWORK_STATE` | Required by the Google Play Billing Library. |
| `com.android.vending.BILLING` | Buying MDot Pro through Google Play. |

MDot does not request storage, contacts, location, camera or microphone permissions. Files are opened only when you choose them through your file manager, the share menu or the system file picker.

### 6. Third-party services and SDKs

- **Google Play Billing Library** — for the MDot Pro purchase. Payment is processed by Google; we receive no payment details.
- Open-source components that run entirely on the device and send nothing: PDF.js, Mermaid, KaTeX, commonmark-java, jsoup, Kuromoji (Japanese dictionary) and bundled fonts. The full list is in the app under Settings › Open-source licenses.

There are no ad networks, analytics or crash-reporting libraries.

### 7. Files you export

When you export a document as Markdown or PDF, MDot writes it only to the location you choose. Exported files are under your control.

### 8. Children's privacy

MDot is not directed at children under 13. The app knowingly collects no data from anyone, including children.

### 9. Changes to this policy

This policy may be updated as the app evolves. Updates are reflected by changing the "Last updated" date at the top of this page.

### 10. Contact

[contact@13each.com](mailto:contact@13each.com)

---

<a id="japanese"></a>

## 日本語

### 要約

MDot は Markdown と PDF のビューアです。**個人データの収集・販売・共有は一切行わず、文書が端末の外に出ることはありません。** 広告、解析ツール、アカウント、サーバーはありません。購入の処理はすべて Google Play が行います。

### 1. 収集する情報

**ありません。** 開発者が個人情報、文書の内容、利用データ、テレメトリ、クラッシュレポート、解析データを受け取ることはありません。

### 2. 端末内に保存される情報

MDot はアプリ専用の領域に次のものを保存します。

| 保存するもの | 目的 |
|---|---|
| 開いた文書（Markdown・PDF）の写し | 元のファイルを移動・削除しても読めるように、MDot 自身の写しを持ちます。 |
| ライブラリ：タイトル、本文の一部、ファイルサイズ、取り込み元の場所、開いた日時、お気に入り、しおり、読んだ位置、ふりがなの設定 | ライブラリの表示と、続きから読むため。 |
| 保存していない編集（下書き） | アプリが閉じても編集が消えないように。 |
| ゴミ箱に移した文書 | 30日間は元に戻せるように残し、その後自動で削除します。 |
| 表示と読み上げの設定（言語、テーマ、書体、文字サイズ、話す速さ、選んだ声） | 設定を覚えるため。 |
| MDot Pro を持っているか（Google Play の購入状態の写し） | オフラインでも Pro を使えるように。正しい情報は Google Play にあります。 |

文書はライブラリからいつでも削除でき、ゴミ箱も空にできます。アプリのデータを消去するか、アンインストールするとすべて削除されます。MDot が元のファイルを変更・削除することはありません。

**Android のバックアップ。** **ご自身の Google アカウント**への Android 標準バックアップに含まれるのは、表示と読み上げの設定だけです。文書の写し、ライブラリ、下書き、ファイルの場所、読んだ位置、Pro の写しはバックアップから**除外**しています。バックアップは Google がお客様のアカウントで管理しており、開発者は見ることができません。

### 3. ネットワークの利用

MDot は次の2つの目的にだけ `INTERNET` 権限を使います。

- **文書の中にあるインターネット上の画像。** 文書にウェブ上の画像があると、ブラウザと同じように読み込みます。そのため、画像の配信元には端末からの要求（IP アドレスなど）が届きます。**設定 › 読書 › インターネット上の画像を表示**でオフにできます。文字、図、数式、コードなど、それ以外はすべて端末の中で表示します。
- **Google Play Billing Library による Google Play での購入。**

文書やその内容、ファイル名をどこかに送ることはありません。文書の中のリンクは、タップしたときだけブラウザで開きます。

### 4. 読み上げ

読み上げを使うと、選んだ文が端末に入っている音声エンジン（Google や Samsung など）に渡されます。MDot の声の一覧には、オフラインで使える声だけを表示しています。エンジン自体の扱いは、その提供元の方針によります。

### 5. 権限とその理由

| 権限 | 理由 |
|---|---|
| `INTERNET` | 文書の中の画像の読み込み（オフにできます）と Google Play での購入。 |
| `ACCESS_NETWORK_STATE` | Google Play Billing Library が必要とするため。 |
| `com.android.vending.BILLING` | Google Play で MDot Pro を購入するため。 |

ストレージ、連絡先、位置情報、カメラ、マイクの権限は求めません。ファイルは、ファイルアプリ、共有メニュー、システムのファイル選択からご自身が選んだときだけ開きます。

### 6. 第三者のサービス・SDK

- **Google Play Billing Library** — MDot Pro の購入のため。支払いは Google が処理し、開発者が支払い情報を受け取ることはありません。
- 端末の中だけで動き、何も送信しないオープンソースの部品：PDF.js、Mermaid、KaTeX、commonmark-java、jsoup、Kuromoji（日本語の辞書）、内蔵の書体。一覧はアプリの「設定 › オープンソースライセンス」にあります。

広告、解析、クラッシュレポートのライブラリは含みません。

### 7. 書き出したファイル

文書を Markdown や PDF に書き出すと、ご自身が選んだ場所にだけ保存します。書き出したファイルはお客様が管理します。

### 8. 子どものプライバシー

MDot は13歳未満の子どもを対象としていません。子どもを含め、誰からもデータを収集しません。

### 9. 本方針の変更

アプリの更新に合わせて本方針を変えることがあります。更新はページ上部の「Last updated」の日付で示します。

### 10. お問い合わせ

[contact@13each.com](mailto:contact@13each.com)

---

<a id="korean"></a>

## 한국어

### 요약

MDot은 Markdown·PDF 뷰어입니다. **개인 데이터를 수집·판매·공유하지 않으며, 문서는 기기 밖으로 나가지 않습니다.** 광고, 분석 도구, 계정, 서버가 없습니다. 구매는 모두 Google Play가 처리합니다.

### 1. 수집하는 정보

**없습니다.** 개발자는 개인정보, 문서 내용, 사용 데이터, 텔레메트리, 크래시 리포트, 분석 데이터를 받지 않습니다.

### 2. 기기에 저장되는 정보

MDot은 앱 전용 저장 공간에 다음을 저장합니다.

| 저장 항목 | 목적 |
|---|---|
| 연 문서(Markdown·PDF)의 사본 | 원본 파일을 옮기거나 지워도 계속 읽을 수 있도록 MDot이 자체 사본을 보관합니다. |
| 라이브러리: 제목, 본문 일부, 파일 크기, 가져온 위치, 연 시각, 즐겨찾기, 북마크, 읽던 위치, 후리가나 설정 | 라이브러리 표시와 이어서 읽기를 위해. |
| 저장하지 않은 편집 내용(초안) | 앱이 닫혀도 편집 내용이 사라지지 않도록. |
| 휴지통으로 옮긴 문서 | 30일 동안 복원할 수 있게 보관한 뒤 자동으로 삭제합니다. |
| 화면·읽어주기 설정(언어, 테마, 글꼴, 글자 크기, 말하는 속도, 고른 목소리) | 설정을 기억하기 위해. |
| MDot Pro 보유 여부(Google Play 구매 상태의 사본) | 오프라인에서도 Pro를 쓸 수 있도록. 기준은 Google Play에 있습니다. |

라이브러리에서 문서를 지우거나 휴지통을 비울 수 있고, 앱 데이터를 지우거나 앱을 삭제하면 모두 지워집니다. MDot은 원본 파일을 바꾸거나 지우지 않습니다.

**Android 백업.** **사용자 본인의 Google 계정**으로 하는 Android 기본 백업에는 화면·읽어주기 설정만 들어갑니다. 문서 사본, 라이브러리, 초안, 파일 위치, 읽던 위치, Pro 사본은 백업에서 **제외**합니다. 백업은 Google이 사용자 계정으로 운영하며 개발자는 볼 수 없습니다.

### 3. 네트워크 사용

MDot은 다음 두 가지 목적으로만 `INTERNET` 권한을 사용합니다.

- **문서 속 인터넷 이미지.** 문서에 웹 이미지가 있으면 브라우저처럼 불러옵니다. 이때 이미지 서버에는 기기의 요청(IP 주소 등)이 전달됩니다. **설정 › 읽기 › 인터넷 이미지 표시**에서 끌 수 있습니다. 글자, 다이어그램, 수식, 코드 등 나머지는 모두 기기 안에서 표시합니다.
- **Google Play Billing Library를 통한 Google Play 구매.**

문서나 그 내용, 파일 이름을 어디로도 보내지 않습니다. 문서 속 링크는 누를 때만 브라우저에서 열립니다.

### 4. 읽어주기

읽어주기를 쓰면 선택한 문장이 기기에 설치된 음성 엔진(Google, Samsung 등)으로 전달됩니다. MDot의 목소리 목록에는 오프라인으로 동작하는 목소리만 표시합니다. 엔진 자체의 처리는 해당 제공자의 방침을 따릅니다.

### 5. 권한과 필요한 이유

| 권한 | 이유 |
|---|---|
| `INTERNET` | 문서 속 이미지 불러오기(끌 수 있음)와 Google Play 구매. |
| `ACCESS_NETWORK_STATE` | Google Play Billing Library가 필요로 합니다. |
| `com.android.vending.BILLING` | Google Play에서 MDot Pro를 구매하기 위해. |

저장소, 연락처, 위치, 카메라, 마이크 권한은 요청하지 않습니다. 파일은 파일 탐색기, 공유 메뉴, 시스템 파일 선택기에서 사용자가 직접 고를 때만 엽니다.

### 6. 제3자 서비스 및 SDK

- **Google Play Billing Library** — MDot Pro 구매용. 결제는 Google이 처리하며 개발자는 결제 정보를 받지 않습니다.
- 기기 안에서만 동작하고 아무것도 전송하지 않는 오픈소스 구성 요소: PDF.js, Mermaid, KaTeX, commonmark-java, jsoup, Kuromoji(일본어 사전), 내장 글꼴. 전체 목록은 앱의 「설정 › 오픈소스 라이선스」에 있습니다.

광고, 분석, 크래시 리포트 라이브러리는 포함하지 않습니다.

### 7. 내보낸 파일

문서를 Markdown이나 PDF로 내보내면 사용자가 고른 위치에만 저장합니다. 내보낸 파일은 사용자가 관리합니다.

### 8. 아동의 개인정보

MDot은 13세 미만 아동을 대상으로 하지 않습니다. 아동을 포함해 누구에게서도 데이터를 수집하지 않습니다.

### 9. 본 방침의 변경

앱이 바뀌면 본 방침도 바뀔 수 있습니다. 갱신은 페이지 상단의 "Last updated" 날짜로 표시합니다.

### 10. 문의

[contact@13each.com](mailto:contact@13each.com)
