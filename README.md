# XuanJian

玄鉴是一个本地运行的 AI 占卜桌面应用，包含五类占卜/排盘能力：

- 梅花易数
- 六爻纳甲
- 灵签占辞
- 八字排盘
- 紫微斗数

前端使用 React + Vite + Electron，后端使用 FastAPI。AI 对话人格为“爻光”，会结合占卜结果、用户档案和本地知识库进行解读。

## 项目结构

```text
backend/          FastAPI 后端、占卜算法、对话编排
frontend/         React/Electron 前端
knowledge_base/   周易、八字、紫微等本地知识库
scripts/          开发和构建脚本
_iztro_ref/       紫微斗数参考实现资料
```

## 环境要求

- Python 3.11+
- Node.js 18+
- npm

## 配置密钥

应用支持本地多用户账户。推荐启动后先创建账户，并在界面右上角 `API` 中为当前账户配置自己的 API Key；每个账户的 API 配置、档案和占卜记录都会分开保存在本机 SQLite 数据库中。

后端仍支持 `backend/config.toml` 作为默认兜底配置。这个文件包含 API key，已经被 `.gitignore` 忽略，不应提交到仓库。

在本地创建 `backend/config.toml`：

```toml
[api]
base_url = "https://api.deepseek.com"
api_key = "你的 API Key"
model = "deepseek-v4-pro"

[server]
host = "127.0.0.1"
port = 9876

[db]
path = "data/xuanjian.db"
```

## 安装依赖

后端：

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

前端：

```powershell
cd frontend
npm install
```

## 开发运行

启动后端：

```powershell
cd backend
uvicorn main:app --host 127.0.0.1 --port 9876 --reload
```

启动前端：

```powershell
cd frontend
npm run dev
```

开发桌面端：

```powershell
cd frontend
npm run electron:dev
```

## 构建

构建前端静态资源：

```powershell
cd frontend
npm run build
```

构建 Windows 桌面安装包：

```powershell
cd frontend
npm run electron:build
```

## 本地数据

以下内容属于本地状态或敏感信息，不会入库：

- `backend/config.toml`
- `backend/data/`
- `data/`
- `logs/`
- `memory/`
- 测试脚本和测试目录
- `node_modules/`
- `dist/`
- `backend/build/`

账户、登录态、每个用户的 API 配置、档案和占卜记录都保存在本地数据库里。

## 注意

本项目的占卜与命理解释仅用于娱乐、学习和传统文化研究，不应作为医疗、法律、投资等高风险决策依据。
