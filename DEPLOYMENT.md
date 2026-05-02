# 🚀 Инструкции за Deploy на Raicommerce Catalog

Този документ съдържа стъпка по стъпка инструкции за публикуване на вашия проект на Netlify или Vercel.

---

## 📋 ПРЕДИ ДА ЗАПОЧНЕТЕ

### 1. Свалете проекта
- Download всички файлове от Bolt.new като ZIP
- Извадете файловете на вашия компютър

### 2. Създайте GitHub Repository (Препоръчително)
Или можете директно да upload-нете файловете на Netlify/Vercel.

---

## 🌐 ВАРИАНТ 1: Deploy на Netlify (ПРЕПОРЪЧАН)

### Стъпка 1: Регистрация
1. Отидете на https://netlify.com
2. Натиснете "Sign up" (безплатно)
3. Влезте с GitHub акаунт (или email)

### Стъпка 2: Deploy проекта

#### Метод A: Drag & Drop (Най-лесно)
1. Отидете на https://app.netlify.com/drop
2. Build-нете проекта локално:
   ```bash
   npm install
   npm run build
   ```
3. Drag & Drop папката `dist` в Netlify Drop зоната
4. Готово! Ще получите URL адрес

#### Метод B: От GitHub (Автоматични updates)
1. Push проекта към GitHub repository
2. В Netlify Dashboard натиснете "Add new site" → "Import an existing project"
3. Изберете "GitHub" и свържете вашия repository
4. Конфигурация (вече е готова в `netlify.toml`):
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Натиснете "Deploy site"

### Стъпка 3: Добавете Environment Variables
1. В Netlify Dashboard → Site settings → Environment variables
2. Добавете следните променливи:

> ⚠️ **СИГУРНОСТ:** Заменете стойностите по-долу с реалните ви Supabase credentials. **Никога не commit-вайте реалните стойности в GitHub repository!** Добавяйте ги само чрез dashboard-а на Netlify/Vercel.

```
VITE_SUPABASE_URL = YOUR_SUPABASE_URL
VITE_SUPABASE_ANON_KEY = YOUR_SUPABASE_ANON_KEY
```

Намерете реалните стойности в: Supabase Dashboard → Project Settings → API

3. Натиснете "Save" и след това "Trigger deploy" за да rebuild-не сайта

### Стъпка 4: Custom Domain (Опционално)
1. Site settings → Domain management → Add custom domain
2. Следвайте инструкциите за свързване на вашия домейн

---

## ⚡ ВАРИАНТ 2: Deploy на Vercel

### Стъпка 1: Регистрация
1. Отидете на https://vercel.com
2. Натиснете "Sign up" (безплатно)
3. Влезте с GitHub акаунт

### Стъпка 2: Deploy проекта

#### Метод A: От GitHub
1. Push проекта към GitHub repository
2. В Vercel Dashboard натиснете "Add New" → "Project"
3. Import вашия GitHub repository
4. Vercel автоматично ще открие Vite setup
5. Натиснете "Deploy"

#### Метод B: Vercel CLI
```bash
npm install -g vercel
vercel login
vercel
```

### Стъпка 3: Добавете Environment Variables
1. Project Settings → Environment Variables
2. Добавете следните променливи:

> ⚠️ **СИГУРНОСТ:** Заменете стойностите по-долу с реалните ви Supabase credentials. **Никога не commit-вайте реалните стойности в GitHub repository!** Добавяйте ги само чрез Vercel Dashboard → Project Settings → Environment Variables.

```
VITE_SUPABASE_URL = YOUR_SUPABASE_URL
VITE_SUPABASE_ANON_KEY = YOUR_SUPABASE_ANON_KEY
```

Намерете реалните стойности в: Supabase Dashboard → Project Settings → API

3. Redeploy проекта

---

## 🔧 ВАЖНИ НАСТРОЙКИ

### Supabase Authentication URLs
След като получите production URL адреса (например: `https://your-site.netlify.app`), трябва да го добавите в Supabase:

1. Отидете на https://supabase.com → вашия проект
2. Authentication → URL Configuration
3. Добавете в "Site URL":
   ```
   https://your-site.netlify.app
   ```
4. Добавете в "Redirect URLs":
   ```
   https://your-site.netlify.app
   https://your-site.netlify.app/**
   ```

### CORS настройки
Supabase автоматично приема заявки от всички домейни за anon key, но за production е добре да ограничите:

1. Supabase Dashboard → API Settings
2. Scroll до "API Settings" → "CORS Allowed Origins"
3. Добавете вашия Netlify/Vercel URL

---

## � Azure AD Configuration

### Необходими настройки за Microsoft OAuth вход

#### 1. Azure Portal → App Registrations → RaicommerceLogistics → Authentication → Redirect URIs

Добавете следния URI (тип **Web**):
```
https://wcsdjfsohqanxcppcvvk.supabase.co/auth/v1/callback
```

> ⚠️ Това е Supabase callback URL — **не** Netlify URL-ът на приложението.
> Netlify URL-ът (`https://online-po-raicommerce-logistics.netlify.app`) се добавя само в Supabase Redirect URLs, **не** тук.

#### 2. Azure Portal → App Registrations → RaicommerceLogistics → Authentication → Supported account types

Трябва да е: **Single tenant — Raicommerce**

#### 3. Azure Portal → App Registrations → RaicommerceLogistics → API permissions

Необходими permissions (Microsoft Graph, Delegated):
- `email`
- `profile`
- `User.Read`

#### 4. Supabase Dashboard → Authentication → Providers → Azure

| Поле | Стойност |
|------|----------|
| Azure enabled | ON |
| Application (client) ID | от Azure → App Registration → Overview → Application (client) ID |
| Secret Value | от Azure → Certificates & secrets → Client secrets → Value (не Secret ID!) |
| Azure Tenant URL | `https://login.microsoftonline.com/<Tenant-ID>` (от Azure → Entra ID → Overview) |

> ⚠️ При грешка `Unable to exchange external code`: проверете че Redirect URI в Azure е точно `https://wcsdjfsohqanxcppcvvk.supabase.co/auth/v1/callback` и Secret Value не е изтекъл.

#### 5. Supabase Dashboard → Authentication → URL Configuration

| Поле | Стойност |
|------|----------|
| Site URL | `https://online-po-raicommerce-logistics.netlify.app` |
| Redirect URLs | `https://online-po-raicommerce-logistics.netlify.app/**` |

> За локална разработка добавете и `http://localhost:5173/**` в Redirect URLs.

---

## �📁 СТРУКТУРА НА ПРОЕКТА

Файловете включват:
- `netlify.toml` - Конфигурация за Netlify
- `vercel.json` - Конфигурация за Vercel
- `.env` - Environment variables (НЕ commit-вайте това в GitHub!)

---

## � Edge Function Environment Variables

Supabase Edge Functions използват отделни environment variables, конфигурирани в **Supabase Dashboard → Project Settings → Edge Functions → Secrets** или чрез Supabase CLI:

```bash
supabase secrets set AZURE_TENANT_ID=your-value
supabase secrets set AZURE_CLIENT_ID=your-value
supabase secrets set AZURE_CLIENT_SECRET=your-value
```

### SharePoint интеграция (`sync-to-sharepoint`)

Функцията записва всеки ред от заявката в SharePoint list `Materials_Requests_Lines` на сайта `https://raicommerce.sharepoint.com/sites/OrdersLogistics` чрез Microsoft Graph API (client credentials flow).

| Променлива | Описание |
|---|---|
| `AZURE_TENANT_ID` | Directory (tenant) ID от Azure Portal → Entra ID → Overview |
| `AZURE_CLIENT_ID` | Application (client) ID от Azure Portal → App Registrations → вашето приложение → Overview |
| `AZURE_CLIENT_SECRET` | Client secret Value от Azure Portal → App Registrations → Certificates & secrets |

#### Необходими стъпки в Azure Portal

1. **App Registration** → **API permissions** → Add permission → **Microsoft Graph** → **Application permissions** → `Sites.ReadWrite.All` → Grant admin consent
2. **App Registration** → **Certificates & secrets** → New client secret → копирайте **Value** (не Secret ID!)
3. Уверете се, че `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` и `AZURE_CLIENT_SECRET` са добавени като Supabase Edge Function secrets

> ⚠️ **НИКОГА** не commit-вайте тези стойности в Git. Добавяйте ги само чрез Supabase Dashboard или CLI.

Шаблонът за всички edge function env vars се намира в `supabase/functions/.env.example`.

---

## �🔒 SECURITY ЗАБЕЛЕЖКИ

### ⚠️ ВАЖНО: .env файл
**НИКОГА не commit-вайте `.env` файла в GitHub!**

`.gitignore` файлът вече включва `.env`, но проверете:
```
# В .gitignore трябва да има:
.env
.env.local
.env.production
```

### Environment Variables в Git
След като push-нете към GitHub:
1. Проверете че `.env` НЕ е в repository
2. Добавете environment variables в Netlify/Vercel dashboard
3. Можете да изтриете локалния `.env` след deploy

---

## ✅ CHECKLIST ПРЕДИ DEPLOY

- [ ] Проектът build-ва успешно (`npm run build`)
- [ ] `.env` е в `.gitignore`
- [ ] Имате Supabase credentials
- [ ] Създали сте account в Netlify или Vercel
- [ ] Готови сте да добавите environment variables

---

## 🆘 TROUBLESHOOTING

### Проблем: Blank страница след deploy
**Решение:**
- Проверете дали сте добавили environment variables
- Проверете browser console за грешки
- Verify Supabase URL и keys са правилни

### Проблем: 404 при refresh на страница
**Решение:**
- `netlify.toml` и `vercel.json` вече са конфигурирани за SPA routing
- Ако все още има проблем, проверете redirects конфигурацията

### Проблем: Authentication не работи
**Решение:**
- Добавете production URL в Supabase Authentication URLs
- Проверете CORS настройките

---

## 📞 ПОМОЩ

Ако имате проблеми:
1. Проверете Netlify/Vercel deploy logs
2. Проверете browser console за грешки
3. Verify environment variables са добавени правилно

---

## 🎉 ГОТОВО!

След успешен deploy вашият Raicommerce Catalog ще е достъпен на публичен URL адрес!

**Полезни команди:**
```bash
# Build локално
npm run build

# Preview production build
npm run preview

# Typecheck
npm run typecheck
```

---

**Успех с публикуването! 🚀**
