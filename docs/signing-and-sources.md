# 永久签名与网页片源配置

## 永久签名
优先恢复曾用于正式安装包的原始密钥。若无法恢复，必须新建一次并安全备份；旧签名安装包不能直接覆盖升级，卸载可能丢失本地数据。
仓库 Settings → Secrets and variables → Actions 中配置 VELIORA_KEYSTORE_BASE64、VELIORA_STORE_PASSWORD、VELIORA_KEY_PASSWORD。密钥别名固定 veliora。不要把密钥或密码提交到仓库。
本地构建使用 android/keystore/veliora.jks，必须与云端为同一份密钥。缺少密钥时停止构建。

## 网页片源
支持 HTTPS 且允许跨域的片源直接访问。其他受信任的公开域名可在 Cloudflare Pages 环境变量 PUBLIC_SOURCE_HOSTS 中填写逗号分隔的精确域名。不要填写内网地址或不可信域名。重定向目标也必须在允许列表内。此设置不保证媒体播放端点支持跨域或代理。

## 验收
桌面适配不在本次范围。仅在用户明确要求构建时执行安装包构建。签名证书指纹、覆盖安装、搜索、剧集、直播、遥控器与性能均需验收。

仓库 Actions 变量 VELIORA_CERT_SHA256 必须设置为永久签名证书的 SHA-256 指纹。构建前后均核对该指纹，不一致则拒绝交付。
