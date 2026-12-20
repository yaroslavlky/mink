<div align="center">
  <img src="assets/logo-rounded.png" alt="" width="80" height="80">

# Mink

**Палитра команд и запуск задач проекта прямо в терминале.**

[English](README.md) · [Документация](https://yaroslavlky.github.io/mink/ru/) · [Пример проекта](examples/demo) · [npm](https://www.npmjs.com/package/@yaroslavlky/mink)

</div>

Mink находит скрипты в пакетах, цели Make и сервисы Compose. Введите несколько букв, выберите задачу и заполните параметры. Перед запуском вы увидите команду, которую выполнит Mink. Те же задачи можно запускать из командной строки и в CI.

[![Палитра Mink с девятью задачами и параметрами команды greet](assets/demo.png)](examples/demo/mink.yml)

## Быстрый старт

Понадобится **Node.js 24+** на macOS, Linux или Windows. В Windows также нужен Windows PowerShell.

```sh
npm install --global @yaroslavlky/mink
```

В каталоге знакомого проекта выведите список доступных задач и откройте палитру. Для этого можно обойтись без `mink.yml`.

```sh
mink list
mink
```

Начните вводить название задачи. Нажмите <kbd>Enter</kbd>, чтобы настроить параметры, <kbd>Ctrl</kbd> + <kbd>O</kbd>, чтобы посмотреть вывод, или <kbd>Ctrl</kbd> + <kbd>S</kbd>, чтобы управлять сервисами.

Команда `mink init` сохраняет найденные задачи в `mink.yml` и не перезаписывает существующий файл. Проверить окружение можно командой `mink doctor`.

## Попробовать на примере

В [демопроекте](examples/demo/mink.yml) используется только стандартная библиотека Node.js. Установите CLI и выполните из корня локальной копии Mink следующие команды.

```sh
cd examples/demo
mink run greet --param person=Ada --no-discovery
mink plan verify --no-discovery
mink run verify --no-discovery
```

`greet` выведет `Hello, Ada.` Затем `plan` покажет порядок выполнения задач без их запуска. Команда `run verify` запустит `lint` и `test` параллельно. Сборка `build` начнётся, когда обе проверки пройдут. Флаг `--no-discovery` оставляет только задачи из `mink.yml`.

Чтобы попробовать управление сервисами, выполните `mink --no-discovery` в той же папке и выберите `develop`. Mink запустит HTTP-сервер на порту `4317`, дождётся его готовности и отправит запрос. Остановить сервер можно на вкладке сервисов.

## Настроить свою задачу

Создайте `mink.yml` в пустой папке или добавьте `greet` в раздел `commands` существующего файла.

```yaml
version: 1
commands:
  greet:
    kind: command
    name: Greet a teammate
    exec: node
    args: ['-e', "console.log('Hello, ' + process.env.PERSON + '!')"]
    params:
      person: { type: string, env: PERSON, default: team }
```

Команда `mink run greet` выведет `Hello, team!`, а `mink run greet --param person=Ada` — `Hello, Ada!`. В палитре для `person` появится поле ввода. Через `exec` и `args` аргументы передаются напрямую в Node.js.

## Дальше

- [Справочник по настройке](https://yaroslavlky.github.io/mink/configuration/) и [схема для редактора](packages/core/schema/mink.schema.json)
- [Зависимости между задачами](https://yaroslavlky.github.io/mink/pipelines/), [сервисы](https://yaroslavlky.github.io/mink/services/) и [проект магазина](examples/clothing-store.mink.yml)
- [Справочник CLI](https://yaroslavlky.github.io/mink/cli/) и [подключение через MCP](https://yaroslavlky.github.io/mink/agents/)

Документация следует за веткой `main` и может опережать версию в npm. Перед обновлением загляните в [раздел о совместимости](https://yaroslavlky.github.io/mink/compatibility/). По умолчанию Mink не отправляет телеметрию. Проверяйте команды перед запуском и храните секреты вне `mink.yml`.

[Сообщить об ошибке или предложить улучшение](https://github.com/yaroslavlky/mink/issues/new/choose) · [Сборка и тестирование](CONTRIBUTING.md) · [Лицензия MIT](LICENSE)
