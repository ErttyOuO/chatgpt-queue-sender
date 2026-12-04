<div align="center">
  <img src="./icons/icon-128.png" alt="ChatGPT Queue Sender icon" width="112" height="112">

# ChatGPT Queue Sender

**Firefox 上的 ChatGPT 訊息佇列助手**  
先排好提示詞，等待上一則回覆真正完成後，再安全地自動送出下一則。

[![Version](https://img.shields.io/badge/version-0.9.12-2f81f7)](#版本資訊)
[![Firefox Add-ons](https://img.shields.io/badge/Firefox%20Add--ons-Install-FF7139?logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/zh-TW/firefox/addon/chatgpt%E4%BD%87%E5%88%97%E7%99%BC%E9%80%81/)
[![Firefox](https://img.shields.io/badge/Firefox-140%2B-FF7139?logo=firefoxbrowser&logoColor=white)](#安裝)
[![Manifest](https://img.shields.io/badge/Manifest-V3-555)](./manifest.json)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](./BUILD.md)
[![Privacy](https://img.shields.io/badge/Telemetry-None-success)](./PRIVACY.md)

**本機佇列 · 自動錯誤重試 · 自訂提示語 JSON 備份 · Markdown／ZIP 匯出 · 對話交接**

### [🦊 從 Firefox Add-ons 安裝](https://addons.mozilla.org/zh-TW/firefox/addon/chatgpt%E4%BD%87%E5%88%97%E7%99%BC%E9%80%81/)

</div>

> [!NOTE]
> 這是針對 ChatGPT 網頁版製作的第三方 Firefox 擴充功能，並非 OpenAI 官方產品，也不需要 OpenAI API Key。

---

## 功能一覽

ChatGPT Queue Sender 會在 ChatGPT 輸入框的 **「+」旁邊**加入一個小型佇列按鈕。你可以先準備多則提示詞，擴充功能會透過原本的 ChatGPT composer 逐則送出，並在確認上一則回答已真正完成後才繼續。

| 功能 | 說明 |
| --- | --- |
| 📨 訊息佇列 | 最多 10 則待送提示詞，自動逐則處理 |
| ⏰ 單次定時發送 | 長按「加入佇列」設定日期與時間；到點由 Firefox 背景排程觸發 |
| 🔒 聊天室隔離 | 每個 conversation ID 使用獨立佇列，不會跨聊天室誤送 |
| 🗂️ 多分頁保護 | 同一聊天室多分頁時，只允許一個分頁持有發送租約 |
| 🛑 安全完成判定 | 避免 ChatGPT 還在 Thinking / Working / Running 時提早送出下一則 |
| 🔁 錯誤自動重試 | 偵測 ChatGPT 錯誤訊息中的 Retry 按鈕；每輪最多自動重試 5 次，至少間隔 4 秒 |
| ✏️ 佇列管理 | 編輯、刪除、排序、複製、停止、繼續與手動重試 |
| 🔔 完成提醒 | 可選提示音與 Firefox / 作業系統通知 |
| 💾 自訂提示語 | 本機保存，不設 30 則硬上限；支援完整 JSON 備份與合併匯入 |
| 🎨 主題與位置整合 | Export & Transfer 貼齊 ChatGPT 頂部標題列，獨立浮層確保可點擊；窄視窗保留精簡圖示，並即時跟隨淺色／深色主題 |
| 📝 Markdown 匯出 | 匯出目前顯示的對話分支 |
| 📦 完整 ZIP 封存 | Markdown + 使用者上傳 + ChatGPT 提供檔案 + 匯出報告 |
| ⬇️ GPT 檔案直接下載 | ChatGPT 提供的檔案連結旁直接顯示下載按鈕，不必先開預覽再進三點選單 |
| 🗃️ 最新檔案列／生成計時 | 「匯出與轉移」下方顯示最新回覆檔案；沒有檔案且仍在生成時顯示經過時間 |
| 🔁 對話交接 | 產生可帶到新聊天室使用的結構化交接摘要 |
| 🌐 中英文介面 | 中文 Firefox 顯示中文，其他 Firefox 語言預設英文 |

---

## 為什麼需要它？

一般情況下，如果你一次有很多工作要交給 ChatGPT，需要等待上一則完成，再手動貼上下一則。

這個擴充功能把流程變成：

```mermaid
flowchart LR
    A[輸入提示詞] --> B[加入佇列]
    B --> C{ChatGPT 是否仍在工作?}
    C -- 是 --> D[繼續等待]
    D --> C
    C -- 否 --> E[確認回答已完成]
    E --> F[送出下一則]
    F --> C
```

特別是在程式開發、工具執行或長回答中，ChatGPT 有時會先恢復 Send 按鈕，但背景工作仍在繼續。v0.8.6 加入更保守的完成判定，降低下一則訊息提早打斷工作的風險。

---

## v0.9.12 生成狀態、計時與送出保護

這一版針對 ChatGPT 還在思考／執行、輸入框卻已經恢復 Send 的情況，重新整理完成判定與送出前檢查。

- 辨識 `data-response-starting` 等即時工作標記，並區分本輪工作與展開的歷史工具紀錄。
- 必須確認本輪最新回覆片段已完成，才會送出下一則；無法確認時顯示「等待回覆完成確認」。
- 以訊息身份區分每一輪，避免頁面移除舊訊息後把多輪計時累加；編輯較早提問建立的新分支也會重新辨識。
- 一般佇列與定時發送都會在插入文字後、點擊 Send 前再次檢查；保留使用者手動輸入的草稿。
- XPI 打包指令每次會重新整理執行檔，避免沿用舊 staging；Markdown 匯出標頭改為自動讀取安裝版本。

實際執行的回歸測試與打包結果記錄在 [VALIDATION_REPORT.md](./VALIDATION_REPORT.md)。

## v0.9.11 自訂提示語備份入口與資料保護

「匯出與轉移」打開後，**匯入 JSON** 與 **匯出 JSON** 會直接出現在「自訂提示語」區塊，不必先新增提示語或進入管理視窗；即使清單是空的，也能直接匯入既有備份。

- 匯入仍採用依提示語 ID 合併的方式，不會清空備份中沒有的既有提示語。
- 保留原本的 Firefox 本機儲存鍵 `cqs_saved_prompts_v1` 與 Gecko 擴充功能 ID，沒有更換提示語資料庫或清除舊資料。
- 若 Firefox 暫時無法讀取本機提示語，介面會暫停新增、匯入與匯出並提供重新載入，不會把讀取失敗誤認為空清單後覆蓋舊資料。

## v0.9.10 重新整理後的佇列恢復修正

修正一個在重新整理 ChatGPT 頁面後可能卡住的情況：如果佇列訊息已成功送出，而且 ChatGPT 的回答在擴充功能恢復執行前就已經完成，頁面上已沒有停止／串流指示器，舊版可能無法確認這輪工作曾經開始，導致佇列一直等待。

現在會將目前可見的助理回覆與送出前保存的對話快照比較；若確認出現新的助理回覆，就會把它視為已發生回覆活動，再依照完成按鈕或穩定閒置判斷完成狀態。這不會只因為 Send 按鈕恢復就提早送出下一則。

- 重新整理後可接續判斷已完成的上一則回覆。
- 避免重新發送已成功送出的訊息。
- 保留原本對工具工作、串流狀態與手動草稿的保護。

## v0.9.9 標題列點擊與窄視窗修正

v0.9.9 保留 v0.9.8 的頂部標題列設計，同時修正按鈕看得到卻無法點擊，以及窄視窗完全不顯示的問題：

- 按鈕改由獨立的固定定位浮層呈現，視覺上仍貼齊 ChatGPT 的分享按鈕，不再掛在 ChatGPT 自行管理的 React 標題列 DOM 裡。
- 提高顯示層級並明確啟用滑鼠／觸控事件，避免被頁面其他 UI 覆蓋。
- 視窗較窄時自動縮成 36px 圖示按鈕；不再於 700px 以下整顆隱藏。
- 依標題列的更多操作與分享按鈕間距調整位置，空間不足時改放在更多操作按鈕左側。

## v0.9.8 標題列整合與主題同步

「匯出與轉移（Export & Transfer）」現在會優先整合到 ChatGPT 頂部標題列的操作區，放在更多操作／分享控制之前；若頁面找不到合適的標題列操作區，則退回原本的浮動位置，不會因此失去入口。

插件會自動辨識 ChatGPT 的淺色／深色主題，並在主題切換時同步更新匯出選單、自訂提示語、對話框、佇列管理、定時面板、預覽列、輸入框旁的佇列按鈕與提示通知。

## v0.9.7 自訂提示語 JSON 備份與合併匯入

自訂提示語庫移除原本的人為 30 則上限（仍受 Firefox 本機儲存空間配額限制），並新增完整 JSON 備份與匯入：

- **匯出所有提示語**：下載包含全部提示語的 JSON 檔案，可作為備份或移轉用途。
- **匯入提示語**：依提示語 ID 合併；相同 ID 的項目會更新，備份中沒有的既有提示語會保留，不會整庫覆蓋。
- 匯入時會檢查資料格式，無效檔案不會直接取代目前的提示語庫。

## v0.9.6 ChatGPT 錯誤自動重試

當 ChatGPT 回覆出現明確的錯誤重試按鈕（Retry／Try again／重試等標籤）時，插件會自動嘗試點擊：

- 每一輪回覆最多自動重試 **5 次**。
- 每次自動重試至少間隔 **4 秒**，避免短時間連續點擊。
- 觸發時會顯示簡短提示，標示目前重試次數。
- 只有偵測到符合條件的重試按鈕才會執行，不會任意點擊一般頁面按鈕。

## v0.9.4 檔案下載狀態回饋

最新檔案清單的每一列右側現在都有自己的下載狀態。點擊後會立即顯示旋轉中的載入圖示，並持續到附件解析與下載啟動流程回傳結果；因此 signed URL 重新解析或附件授權需要數秒時，畫面不會再像沒有反應。

- `旋轉圖示`：正在解析檔案／準備下載。
- `綠色勾勾`：已成功交給 Firefox 下載管理器，或已委派給 ChatGPT 原生下載按鈕。
- `紅色驚嘆號`：解析或啟動失敗；停留在圖示上可看到實際錯誤原因。

狀態以 file ID / URL / 檔名身份保存，因此 React 重繪最新檔案列時，正在下載的 spinner 不會因 DOM 重建而突然消失。對 ChatGPT 原生下載按鈕，勾勾只表示「已交給 ChatGPT 原生下載」，不宣稱瀏覽器已完成傳輸。

## v0.9.3 最新檔案改為直向排列

多檔案不再使用橫向 chip 列。現在「匯出與轉移」下方會讓每個最新檔案各占一列，由上往下排列；檔案格式色框、短檔名、完整 tooltip 與點擊下載行為都維持不變。

為避免一次出現很多檔案時遮住過多聊天內容，檔案區保持窄寬度，約超過 5 列後只在檔案區內做垂直捲動；不再出現橫向捲動。

## v0.9.2 圖片答案與不中斷生成計時

v0.9.2 將 ChatGPT 產生的圖片答案也整合到「匯出與轉移」下方的最新內容列。像 `backend-api/estuary/content?id=file_...` 的 assistant 圖片會顯示成 `IMG` 卡片，可直接透過 Firefox 下載；相同 file ID 會與其他附件來源去重。

生成計時也改為以「本輪 user 訊息」作為唯一開始點。同一輪後續 Thinking、工具執行、檔案整理或 UI 重繪都不會把時間歸零；新聊天室從 draft 路徑轉成正式 conversation 時也會保留原本起點。若 ChatGPT 把「整理檔案／處理文件」等狀態顯示在 assistant turn 外的左上工作區，插件也會把它視為同一輪生成並繼續顯示計時。

## v0.9.1 原生下載整合與聽寫後加入佇列

v0.9.1 把 ChatGPT 自己就能直接下載的產物按鈕也整合進「匯出與轉移」下方的最新檔案列，例如：

- `Firefox／AMO XPI v0.9.0`
- `完整原始碼 ZIP v0.9.0`
- `GitHub-ready 原始碼 ZIP`

這類原生按鈕不會再額外插入一顆下載 icon。最新檔案卡被點擊時，會直接委派給 ChatGPT 原本的下載按鈕，因此正文保持乾淨，但所有最新產物仍集中在同一個地方取得。

另外，若使用者正在使用 ChatGPT 聽寫，短按「加入佇列」會先完成聽寫並等待轉錄文字穩定出現在 composer，再加入佇列；長按設定單次定時發送也使用同一層保護。若轉錄長時間未完成，擴充功能會停止本次加入動作，而不是把不完整文字排進佇列。

## v0.9.0 最新檔案列與生成計時

「匯出與轉移」控制下方新增一條很小的最新活動列，只追蹤**目前最新 assistant 回覆**：

- 偵測到可下載檔案時，每個檔案各占一列並由上往下排列；超過可視高度時只在檔案區內垂直捲動。
- 檔案格式是第一視覺：PDF 紅框、Markdown 白／淺灰框、DOC/DOCX 藍框、試算表綠框、簡報橘框、ZIP/XPI 等封存檔紫框。
- 卡片會保留 `PDF`、`MD`、`DOCX` 等格式文字；長檔名只顯示縮短版本，完整名稱仍保留在 tooltip / aria-label。
- 點擊卡片會沿用直接下載流程，不需要先打開 ChatGPT 原生檔案預覽。
- 如果這一輪回覆正在生成、但尚未偵測到目前回覆的下載檔案，同一位置改顯示 `生成中 00:37` 計時。
- 送出新問題後，上一輪回覆的檔案不會繼續冒充「最新檔案」；在新 assistant turn 尚未出現時會優先顯示本輪計時。
- 生成完成且本輪有檔案時，最新檔案卡會繼續保留，直到下一輪回覆成為最新內容。

此功能不新增權限，直接沿用既有的 `downloads` 權限與 v0.8.10 直接下載安全流程。

## v0.8.6 重點改進

### 更安全的「回答完成」判定

不再只依賴原生 Stop / Send 按鈕。

擴充功能會另外檢查最新 assistant turn 的：

- `aria-busy`、loading、pending、running 狀態
- progress / 工具 Stop / Cancel 控制
- Thinking、Working、Running、Reading、Writing、Editing、Testing 等動態工作狀態
- assistant 完成操作，例如 `copy-turn-action-button`
- 最新可見角色是否仍是尚未得到回答的 user message
- 回覆內容是否已穩定一段保守等待時間

v0.9.12 會辨識 `data-response-starting` 等即時工作標記，並要求完成控制屬於本輪最新的回覆片段。若找不到明確完成控制，會維持等待；不會因為 Send 按鈕恢復，或內容停止變動 12 秒就自動發送。最新活動列會將這種狀態顯示為「等待回覆完成確認」，計時代表本輪開始至今的時間。

生成計時以使用者訊息身份識別新一輪；即使 ChatGPT 移除較舊訊息、畫面中的訊息數量沒有增加，也會在新訊息出現時重新起算。同一則訊息的重新繪製與草稿轉正式聊天室則保留原本起點。

### 修正上傳圖片後佇列按鈕跑位

佇列按鈕現在會優先固定在：

```css
button[data-testid="composer-plus-btn"]
```

並排除圖片 / 附件預覽區中的 Remove、Delete、Close、Preview、Crop、Replace 等控制按鈕，因此上傳圖片或檔案後不應再把佇列按鈕錯誤插入預覽區。

### ZIP Beta 附件解析

目前可辨識多種 ChatGPT 附件來源，包括：

- `file ID`
- `asset ID`
- `sandbox:/mnt/data/...`
- `/mnt/data/...`
- URL encoded sandbox path
- 隱藏 tool / system 節點
- 沒有 `href`、只有 React metadata 的下載按鈕

同一附件若同時具有 ID 與 sandbox path，會合併並保留多種下載策略，降低漏抓與重複封存。

---

## 安裝

### 方法 A：Firefox Add-ons 官方商店（推薦）

ChatGPT Queue Sender 已正式上架 Firefox Add-ons，可直接從 Mozilla 官方商店安裝與接收後續更新。

**[🦊 前往 Firefox Add-ons 安裝 ChatGPT 佇列發送/批次發送](https://addons.mozilla.org/zh-TW/firefox/addon/chatgpt%E4%BD%87%E5%88%97%E7%99%BC%E9%80%81/)**

本 repository 目前的原始碼版本為 **v0.9.12**。這次 v0.9.12 XPI 尚未提交 Mozilla 審核，因此官方商店公開版可能落後；請以 Firefox Add-ons 頁面實際顯示的版本為準。

安裝後開啟或重新整理：

- `https://chatgpt.com/`
- `https://chat.openai.com/`

確認 ChatGPT 輸入框的 `+` 旁邊出現佇列按鈕即可。

> [!NOTE]
> Firefox Add-ons 頁面亦標示此擴充功能可用於 Firefox for Android。部分完整匯出、轉移與桌面操作流程仍以 Firefox Desktop 為主要測試環境。

### 方法 B：從原始碼暫時載入

適合開發、測試、除錯或自行檢查原始碼。一般使用者建議直接使用上方 Firefox Add-ons 正式版本。

1. 下載或 clone 此 repository。
2. 在 Firefox 開啟：

   ```text
   about:debugging#/runtime/this-firefox
   ```

3. 點擊 **Load Temporary Add-on / 載入暫時附加元件**。
4. 選擇 repository 根目錄中的 `manifest.json`。
5. 開啟或重新整理 ChatGPT。
6. 確認輸入框的 `+` 旁邊出現佇列按鈕。

> [!IMPORTANT]
> 暫時載入只適合開發與測試，Firefox 關閉後會失效。日常使用請安裝 Firefox Add-ons 商店正式版本。

### Firefox 版本

- Firefox Desktop：**140.0+**
- Firefox Android manifest 最低版本：**142.0+**
- Firefox Add-ons：**已正式上架**
- 匯出與轉移等介面目前仍以 Firefox 桌面版為主要支援／測試環境

---

## 基本使用方式

### 加入訊息佇列

1. 在 ChatGPT 輸入框輸入提示詞。
2. 點擊 `+` 旁邊的 **加入佇列** 按鈕。
3. 加入佇列即代表確認，不需要再按「開始」。
4. 如果 ChatGPT 正在工作，擴充功能會等待。
5. 上一則回答真正完成後，才會處理下一則。

你也可以用單獨一行：

```text
---
```

把輸入內容分成多則訊息後一次加入佇列。

### 單次定時發送（v0.8.7 起）

> **v0.8.8 UI 更新：** 長按面板只負責設定內容與時間。設定完成後，定時訊息會直接出現在原本右下角的佇列管理抽屜，和一般佇列放在同一個位置；以「定時」標籤與預定時間區分。

**長按輸入框 `+` 旁邊的「加入佇列」按鈕約 0.7 秒**，即可開啟小型定時設定面板。

定時發送和一般佇列分開，**每一筆排程都只執行一次，不會循環**。

1. 在 ChatGPT 輸入框準備要發送的內容。
2. 長按「加入佇列」。
3. 在定時面板確認／編輯文字。
4. 選擇日期與時間。
5. 點擊 **設定定時發送**。
6. 原本輸入框若仍是同一段文字，設定成功後會自動清空。
7. 到達排定時間時，Firefox 背景排程會尋找綁定的聊天室分頁並嘗試送出。

排程使用 `browser.alarms` 的絕對時間 (`when`)。時間來源是 Firefox／作業系統時鐘；現代作業系統通常會透過網路自動校時，本擴充功能**不會為了校時連線到第三方時間伺服器**。

時間到時，即使：

- ChatGPT 分頁不是目前作用中的分頁
- 你正在瀏覽其他網站
- Firefox 視窗已最小化

只要 **Firefox 仍在執行、目標 ChatGPT 聊天室分頁仍可被擴充功能找到且頁面可操作**，背景腳本仍會嘗試發送。

每次定時發送會顯示：

- 排程時間到、開始嘗試發送
- 發送成功
- 或發送失敗與原因

為避免誤送，以下情況會直接判定這次單次排程失敗，而不是偷偷延後重試：

- 目標聊天室已關閉或切到其他聊天室
- ChatGPT 當下仍在處理另一個回覆
- 同一聊天室另一個分頁正在執行佇列
- 輸入框已有未送出的手動草稿
- Firefox 未能在排定時間附近執行，且已超過 2 分鐘容許範圍

> [!IMPORTANT]
> Firefox **完全關閉**時，擴充功能無法在關閉期間操作 ChatGPT。v0.8.7 會把未來排程保存在本機並在 Firefox 背景重啟後重建 alarm；若已錯過時間超過 2 分鐘，則會標記失敗而不補送，避免很晚之後突然送出舊訊息。

### 管理佇列

右下角管理抽屜可用來：

- 查看目前待送內容
- 編輯
- 刪除
- 上移 / 下移
- 複製
- 停止後續發送
- 在適合的情況下繼續或重試
- 復原剛加入的訊息

重新整理頁面後，佇列、暫停狀態與已提交狀態仍會保留。

---

## 完成提醒

工具列 popup 可設定：

- 回覆完成提醒總開關
- 柔和提示音
- Firefox / 作業系統通知
- 只在離開目前 ChatGPT 分頁時提醒
- 測試提醒

v0.8.7 起 `notifications` 為必要權限，用來保證定時發送可以回報觸發／成功／失敗；上方開關仍只控制一般「回覆完成」系統通知。

---

## 自訂提示語

「匯出與轉移」選單也提供本機提示語庫：

- 提示語數量不設 30 則上限（仍受 Firefox 本機儲存空間配額限制）
- 自訂名稱與完整內容
- 編輯、刪除、排序
- 滑鼠移入後快速複製或發送
- 一鍵匯出全部提示語為 JSON 備份
- 從 JSON 匯入；依提示語 ID 合併，不會清空未包含在備份中的既有提示語
- 全聊天室共用提示語庫
- 實際發送時仍只會加入目前聊天室的佇列

資料保存在 Firefox WebExtension 本機 storage。建議定期匯出備份。

## 介面位置與深色模式

- **v0.9.9 起**，桌面版「匯出與轉移」改用獨立固定浮層貼齊分享按鈕，不再被 ChatGPT 標題列的 DOM 層級或重繪影響；窄視窗保留 36px 圖示入口，低於 700px 也不會消失。
- **v0.9.8** 首次加入 ChatGPT 頂部標題列整合與淺色／深色主題同步。
- 自動偵測 ChatGPT 目前的淺色／深色主題，並在主題變更時即時同步匯出選單、提示語管理、對話框、佇列管理、排程面板、預覽列、輸入框旁的佇列按鈕與提示通知。
- 深色模式使用深灰表面與淺色文字，不再使用白色面板。


---

## GPT 提供檔案直接下載

從 v0.8.9 開始，ChatGPT 回覆中的檔案引用旁會多一顆小型下載按鈕；v0.8.10 進一步支援沒有 `data-file-citation-*`、但使用 `library-file-icon` 的一般檔案按鈕。

原本的檔名按鈕完全保留：

- 點檔名 → 仍可進入 ChatGPT 原生預覽
- 點右側下載圖示 → 直接交給 Firefox 下載管理器

擴充功能會優先讀取 ChatGPT 檔案引用上的 `data-file-citation-primary-file-id`，重新解析目前登入狀態可用的下載網址，再開始下載。若簽名網址在短時間內失效，背景腳本會透過 file ID 再解析一次，而不是要求使用者重新開啟預覽。

此功能只注入到 **ChatGPT assistant 回覆中的檔案引用**；使用者自己的上傳引用不會被額外加上這顆按鈕。直接下載按鈕本身也會被 Markdown／ZIP 匯出器排除，不會污染聊天原文或造成附件重複。

> [!NOTE]
> v0.8.9 起使用 Firefox `downloads` 權限，用途只有在使用者明確點擊這顆下載按鈕時，將選定檔案交給 Firefox 原生下載管理器。v0.8.10 不新增 `cookies` 權限，並修正一般 Firefox cookie store 被錯誤傳入下載 API 的問題。

---

## 匯出與轉移

### Markdown 匯出

可以把目前 ChatGPT 顯示的對話分支匯出成 Markdown，保留常見內容結構，例如：

- User / ChatGPT 角色
- 訊息順序
- 標題
- 粗體與清單
- 引言
- 程式碼區塊與 inline code
- 表格
- 連結
- 圖片替代文字
- 可見附件資訊

### 完整對話 ZIP `Beta`

ZIP 封存會在本機建立，預期結構如下：

```text
聊天室名稱.zip
├── 聊天室名稱.md
├── 使用者上傳/
├── ChatGPT提供/
└── 匯出報告.txt
```

英文 Firefox 則使用：

```text
Conversation title.zip
├── Conversation title.md
├── User Uploads/
├── Provided by ChatGPT/
└── export-report.txt
```

匯出前可檢查附件清單，並依 `V1`、`V2`、`2.0`、`2.1`、`修改版`、`最終版`、`(1)`、`(2)` 等檔名資訊預設選擇較新的版本。

> [!WARNING]
> ZIP 封存仍標示為 **Beta**。舊附件可能因 HTTP 403、權限撤銷、簽名下載網址過期，或 ChatGPT 網頁結構改變而無法下載。單一附件失敗不會中止整份 ZIP，原因會寫入匯出報告。

### 對話交接摘要

擴充功能可以：

1. 顯示標準化交接指令供使用者預覽。
2. 允許修改內容。
3. 將交接指令排入目前聊天室佇列。
4. 回覆完成後提供快速複製交接摘要。

適合把長對話的專案狀態帶到新聊天室繼續。

---

## 聊天室與多分頁安全機制

佇列不是所有 ChatGPT 分頁共用的一份全域資料。

- 已建立聊天室：以 **conversation ID** 建立獨立 scope
- 尚未建立 conversation ID 的新聊天：使用目前 Firefox **tab ID** 建立 draft scope
- 同一聊天室同時開啟多個分頁：透過 `storage.session` 持久租約限制只有一個分頁可發送
- 切換聊天室：舊聊天室佇列保留，不會被帶到新聊天室送出
- 背景腳本短暫重新啟動：租約仍可恢復，降低多分頁重複發送風險

---

## 隱私與權限

ChatGPT Queue Sender：

- 不需要 OpenAI API Key
- 不使用開發者控制的遠端伺服器
- 不使用 analytics / telemetry / tracking
- 不含廣告 SDK
- 不載入遠端程式碼
- 不會把佇列或匯出的聊天內容傳送給開發者

必要權限：

```json
"permissions": ["storage", "alarms", "notifications", "downloads"]
```

- `storage`：保存聊天室佇列、自訂提示語與單次定時排程。
- `alarms`：讓 Firefox 背景在指定絕對時間觸發一次性定時發送。
- `notifications`：顯示定時發送的觸發、成功或失敗結果；一般「回覆完成通知」仍可在 popup 中自行關閉。

- `downloads`：只有在使用者點擊 GPT 檔案旁的直接下載按鈕時啟動 Firefox 下載管理器

附件封存需要存取 ChatGPT / OpenAI / oaiusercontent 控制的檔案主機。背景腳本只允許指定 OpenAI 相關 HTTPS 網域，其他網站會在程式層被拒絕。

完整說明請閱讀 **[PRIVACY.md](./PRIVACY.md)**。

---

## 開發環境

需求：

- Node.js **20+**
- npm **10+**

安裝依賴：

```bash
npm ci
```

執行完整驗證：

```bash
npm run verify
```

常用測試：

```bash
npm run check
npm run test:pure
npm run test:safety
npm run test:schedule
npm run test:dom
npm run lint:amo
```

`npm run verify` 會組合語法 / 靜態檢查、模擬測試、jsdom UI 測試以及 Mozilla `addons-linter`。

更多資訊：

- **[BUILD.md](./BUILD.md)** — 建置與 XPI / source ZIP 封裝方式
- **[TESTING.md](./TESTING.md)** — 完整人工與自動測試清單
- **[VALIDATION_REPORT.md](./VALIDATION_REPORT.md)** — v0.9.2 的歷史驗證報告

---

## 專案結構

```text
.
├── manifest.json
├── background.js
├── content.js
├── content.css
├── i18n.js
├── _locales/
│   ├── en/
│   ├── zh_CN/
│   └── zh_TW/
├── icons/
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   ├── icon-64.png
│   ├── icon-96.png
│   ├── icon-128.png
│   ├── icon-256.png
│   └── icon-512.png
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── export/
│   ├── archive-export.js
│   ├── conversation-api.js
│   ├── conversation-export.js
│   ├── custom-prompts.js
│   ├── direct-download.js
│   ├── handoff-prompt.js
│   ├── markdown-converter.js
│   ├── recent-files.js
│   ├── zip-writer.js
│   └── export-ui.css
├── tests/
├── scripts/
├── BUILD.md
├── TESTING.md
├── PRIVACY.md
├── CHANGELOG.md
├── FIREFOX_STORE_LISTING.md
├── AMO_UPLOAD_NOTES.md
└── VALIDATION_REPORT.md
```

---

## 文件

| 文件 | 用途 |
| --- | --- |
| [BUILD.md](./BUILD.md) | 本機測試、建立 AMO XPI、建立 source ZIP |
| [TESTING.md](./TESTING.md) | 詳細測試案例與回歸檢查 |
| [PRIVACY.md](./PRIVACY.md) | 中英文隱私權政策 |
| [CHANGELOG.md](./CHANGELOG.md) | 版本變更紀錄 |
| [FIREFOX_STORE_LISTING.md](./FIREFOX_STORE_LISTING.md) | Firefox Add-ons 商店文案與權限說明 |
| [AMO_UPLOAD_NOTES.md](./AMO_UPLOAD_NOTES.md) | AMO 上傳注意事項 |
| [VALIDATION_REPORT.md](./VALIDATION_REPORT.md) | v0.9.2 歷史驗證報告 |

---

## 已知限制

- ChatGPT 是持續更新的網頁應用，DOM / React 結構改變後可能需要更新 selector 或狀態判定。
- ZIP Beta 無法保證已失效、權限被撤銷或簽名網址已過期的舊附件仍可下載。
- 擴充功能不會繞過 ChatGPT 的登入、訂閱、模型存取、訊息額度或速率限制。
- 完整匯出 / 轉移介面目前主要以 Firefox 桌面版為測試目標。
- 暫時載入未簽署版本只適合開發與測試。

如果遇到問題，回報時建議附上：

1. Firefox 版本
2. 擴充功能版本
3. 發生問題的功能
4. 是否可重現
5. Console 錯誤（若有）
6. ZIP 問題請附 `匯出報告.txt` / `export-report.txt`，但請先確認內容中沒有不想公開的私人資訊

---

## 版本資訊

目前版本：**v0.9.12**

Firefox Add-ons：**已正式上架** — [前往官方商店安裝](https://addons.mozilla.org/zh-TW/firefox/addon/chatgpt%E4%BD%87%E5%88%97%E7%99%BC%E9%80%81/)

目前 repository / source 為 **v0.9.12**；此版本尚未提交 Mozilla 審核，商店版請以官方頁面顯示的版本為準。

近期重點：

- **v0.9.12** — 補強生成狀態、每輪計時與送出前檢查；修正訊息虛擬化及編輯分支的完成判定；打包自動更新原始碼
- **v0.9.11** — 匯入／匯出直接顯示於自訂提示語主畫面；保護既有本機提示語；修正 Windows XPI 打包路徑並加入成品驗證
- **v0.9.10** — 修正頁面重新整理後已完成回覆的佇列恢復判斷，避免佇列卡住或重複發送
- **v0.9.9** — 修正頂部匯出按鈕無法點擊與窄視窗隱藏；改用獨立高層級浮層，並保留 36px 精簡圖示
- **v0.9.8** — Export & Transfer 整合至 ChatGPT 頂部標題列；淺色／深色主題即時同步至相關介面
- **v0.9.7** — 自訂提示語移除 30 則硬上限；新增完整 JSON 備份與依 ID 合併匯入
- **v0.9.6** — 偵測 ChatGPT 錯誤重試按鈕並自動點擊；每輪最多 5 次、至少間隔 4 秒
- **v0.9.4** — 最新檔案列新增逐檔下載 spinner、成功勾勾、失敗圖示與錯誤提示
- **v0.9.3** — 最新檔案列改為直向堆疊；移除橫向捲動，過多檔案改為區塊內垂直捲動
- **v0.9.2** — 生成圖片加入最新內容列；同一輪生成／整理檔案狀態不再重置計時
- **v0.9.1** — 原生 XPI／ZIP 等產物按鈕整合進最新檔案列；聽寫中按加入佇列會先完成轉錄再排入
- **v0.9.0** — 「匯出與轉移」下新增最新檔案列；以格式色框快速辨識 PDF／MD／DOCX 等檔案，無檔案且回覆仍在生成時顯示計時
- **v0.8.10** — 修正 Firefox `cookieStoreId` 下載權限錯誤，並支援沒有 citation attributes 的 `library-file-icon` 檔案按鈕
- **v0.8.9** — ChatGPT 提供檔案的引用旁新增直接下載按鈕，略過原生預覽／三點下載流程
- **v0.8.8** — 定時訊息改與一般佇列顯示在同一個右下角管理抽屜；長按面板只負責設定時間
- **v0.8.7** — 新增長按「加入佇列」的一次性定時發送、背景 alarm、成功／失敗通知與聊天室綁定防誤送
- **v0.8.6** — 防止 ChatGPT 工具 / 程式工作尚未完成時誤送下一則；修正圖片上傳後佇列按鈕錯位
- **v0.8.5** — 補強 React 無 `href` 下載按鈕、sandbox-only 附件、hidden tool/system 附件解析
- **v0.8.4** — 完整對話 ZIP 加入 `Beta` 標籤
- **v0.8.2** — 多分頁租約、雙語介面與驗證流程補強
- **v0.7.0** — 自訂提示語庫
- **v0.6.0** — 完整對話 ZIP 封存
- **v0.5.0** — Markdown 匯出與對話交接
- **v0.4.0** — 回覆完成提醒

完整內容請看 **[CHANGELOG.md](./CHANGELOG.md)**。

---

## English Summary

**ChatGPT Queue Sender v0.9.12** is a local-first Firefox extension for the ChatGPT web interface. It is officially available on [Firefox Add-ons](https://addons.mozilla.org/zh-TW/firefox/addon/chatgpt%E4%BD%87%E5%88%97%E7%99%BC%E9%80%81/) and adds a conversation-scoped prompt queue, automatic retry for visible ChatGPT generation errors, reusable saved prompts with JSON backup/import, completion alerts, Markdown export, a Beta ZIP conversation archive with selected attachments, and handoff tools.

The extension waits for the current ChatGPT response to actually finish before submitting the next queued prompt. v0.9.6 adds bounded automatic retry when ChatGPT exposes an explicit Retry button (up to five attempts per response, at least four seconds apart). v0.9.7 adds full saved-prompt JSON backup and merge-based import. v0.9.8 introduced top-header placement and live light/dark theme synchronization. v0.9.9 keeps the control clickable in an independent top-layer overlay and preserves a compact icon at narrow viewport widths. v0.9.10 fixes queue recovery when a response finishes before the extension resumes after a page refresh. v0.9.11 exposes prompt backup/restore directly in the main menu and prevents storage-read failures from overwriting saved prompts. v0.9.12 recognizes current response-starting markers, requires completion evidence from the latest response segment, resets the timer by message identity, and rechecks the page immediately before queue or scheduled submission. It also prevents virtualized older turns from confirming a new submission and recognizes edited conversation branches.

Key points:

- Conversation-scoped local queues
- One-time scheduled sends with background alarms and success/failure notifications
- Multi-tab lease protection
- Conservative completion detection
- Bounded automatic retry for explicit ChatGPT error / Retry controls (up to five attempts per response, at least four seconds apart)
- Saved prompt library with JSON backup and merge import; no fixed 30-item cap
- ChatGPT header placement for Export & Transfer and live light/dark theme synchronization
- Configurable completion sound/notification settings; scheduled-send result notifications are always local
- Direct-download button beside ChatGPT-provided file citations
- Markdown export
- ZIP archive Beta with attachment review and version selection
- Conversation handoff workflow
- Chinese UI for Simplified/Traditional Chinese Firefox; English for other Firefox UI languages
- No OpenAI API key
- Official Firefox Add-ons distribution
- No developer-controlled server
- No analytics or telemetry

See **[BUILD.md](./BUILD.md)** for development and packaging instructions and **[PRIVACY.md](./PRIVACY.md)** for the full privacy policy.

---

<div align="center">
  <sub>Built for a safer, more organized ChatGPT workflow on Firefox.</sub>
</div>
