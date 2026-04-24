# VMTech Edit Image

![VMTech Edit Image](./Vmtech_logo.jpg)

`VMTech Edit Image` is a community node for `n8n` that processes raster images with `sharp` and a custom text rendering pipeline based on `fontkit`.

Package name: `n8n-nodes-vmtech-edit-image`  
Node name in n8n: `VMTech Edit Image`

## Русский

### Что это

`VMTech Edit Image` это кастомная нода для `n8n`, которая работает рядом со встроенной `Edit Image` и не изменяет core `n8n`.

Нода поддерживает:

- `information`
- `multiStep`
- `blur`
- `border`
- `composite`
- `create`
- `crop`
- `draw`
- `rotate`
- `resize`
- `shear`
- `text`
- `transparent`
- `flip`
- `flop`
- `pad`
- `sharpen`
- `opacity`
- `format`

Особенности:

- последовательный multi-step pipeline
- binary image на входе и binary image на выходе
- без `ImageMagick`, `GraphicsMagick` и shell-команд
- более стабильный рендер текста через SVG overlay + `sharp`
- поддержка кастомных шрифтов

### Что нужно пользователю для работы в Docker n8n

Для большинства операций достаточно просто установить пакет как community node.

Дополнительно важно:

- `n8n` должен быть self-hosted
- community packages не должны быть отключены
- папка `~/.n8n` должна быть сохранена через volume
- если нужен текст с кастомными шрифтами, нужно примонтировать папку со шрифтами в контейнер

Если пользователь не использует операцию `text`, отдельный mount шрифтов обычно не нужен.

### Обязательный Docker volume для community nodes

```yaml
services:
  n8n:
    image: n8nio/n8n:latest
    volumes:
      - ./n8n_data:/home/node/.n8n
```

Без этого установленный community module может пропасть после пересоздания контейнера.

### Рекомендуемый Docker volume для шрифтов

Если пользователь хочет использовать операцию `text` с собственными шрифтами:

```yaml
services:
  n8n:
    image: n8nio/n8n:latest
    volumes:
      - ./n8n_data:/home/node/.n8n
      - ./fonts:/usr/share/fonts/truetype/custom:ro
```

Нода ищет шрифты в:

- `/usr/share/fonts/truetype/custom`
- `/srv/fonts`

Для Docker runtime основной путь это `/usr/share/fonts/truetype/custom`.

### Установка в Docker n8n после публикации в npm

Вариант через UI `n8n`:

1. Открыть `Settings > Community Nodes`
2. Нажать `Install`
3. Указать пакет `n8n-nodes-vmtech-edit-image`
4. Дождаться установки
5. Перезапустить контейнер `n8n`, если это требуется вашей конфигурацией

Вариант вручную внутри контейнера:

```bash
docker exec -it <n8n-container> sh
mkdir -p ~/.n8n/nodes
cd ~/.n8n/nodes
npm install n8n-nodes-vmtech-edit-image
exit
docker restart <n8n-container>
```

Важно:

- устанавливать пакет лучше внутри контейнера, а не на хосте
- это особенно важно для зависимостей вроде `sharp`, которым нужен корректный runtime под конкретную ОС контейнера


### Возможные проблемы

Если нода не загружается после рестарта:

- проверьте, что `~/.n8n` сохранён через volume
- проверьте, что community nodes не отключены
- при необходимости можно включить `N8N_REINSTALL_MISSING_PACKAGES=true`, но это запасной вариант

Если не работает `text`:

- проверьте mount шрифтов
- проверьте, что в контейнере реально есть `.ttf` или `.otf` файлы

### Локальная разработка

```bash
npm install
npm test
npm run build
```

## English

### What It Is

`VMTech Edit Image` is a custom `n8n` community node that works alongside the built-in `Edit Image` node without modifying `n8n` core.

Supported operations:

- `information`
- `multiStep`
- `blur`
- `border`
- `composite`
- `create`
- `crop`
- `draw`
- `rotate`
- `resize`
- `shear`
- `text`
- `transparent`
- `flip`
- `flop`
- `pad`
- `sharpen`
- `opacity`
- `format`

Highlights:

- sequential multi-step pipeline
- binary image input and binary image output
- no `ImageMagick`, `GraphicsMagick`, or shell-based image tooling
- more reliable text rendering through SVG overlays and `sharp`
- custom font support

### What Docker n8n Users Need

For most image operations, users only need to install the package as a community node.

Additional requirements:

- `n8n` must be self-hosted
- community packages must be enabled
- the `~/.n8n` directory should be persisted with a Docker volume
- if users need the `text` operation with custom fonts, they should mount a font directory into the container

If users don't use the `text` operation, the font mount is usually not required.

### Required Docker Volume for Community Nodes

```yaml
services:
  n8n:
    image: n8nio/n8n:latest
    volumes:
      - ./n8n_data:/home/node/.n8n
```

Without this, the installed community package may disappear when the container is recreated.

### Recommended Docker Volume for Fonts

If users want to use the `text` operation with custom fonts:

```yaml
services:
  n8n:
    image: n8nio/n8n:latest
    volumes:
      - ./n8n_data:/home/node/.n8n
      - ./fonts:/usr/share/fonts/truetype/custom:ro
```

The node searches for fonts in:

- `/usr/share/fonts/truetype/custom`
- `/srv/fonts`

For Docker runtime, the primary path is `/usr/share/fonts/truetype/custom`.

### Install in Docker n8n After Publishing to npm

Install through the `n8n` UI:

1. Open `Settings > Community Nodes`
2. Select `Install`
3. Enter the package name `n8n-nodes-vmtech-edit-image`
4. Install the package
5. Restart the `n8n` container if required by your setup

Manual install inside the container:

```bash
docker exec -it <n8n-container> sh
mkdir -p ~/.n8n/nodes
cd ~/.n8n/nodes
npm install n8n-nodes-vmtech-edit-image
exit
docker restart <n8n-container>
```

Important:

- it is better to install the package inside the container, not on the host
- this matters especially for dependencies such as `sharp`, which need binaries compatible with the container runtime


### Common Problems

If the node doesn't load after restart:

- make sure `~/.n8n` is persisted with a volume
- make sure community nodes are enabled
- if needed, `N8N_REINSTALL_MISSING_PACKAGES=true` can be used as a fallback

If `text` doesn't work:

- check the fonts mount
- check that `.ttf` or `.otf` files are actually available inside the container

### Local Development

```bash
npm install
npm test
npm run build
```
