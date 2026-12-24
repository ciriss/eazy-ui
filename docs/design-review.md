# eazy-ui 设计与评审手册

> 设计最难的就是，在恰好的地方有克制。

第一轮重做整库的视觉层级，第二轮逐个检查按钮、文字和动效。后续的[品牌形状与颗粒动效](#品牌形状与颗粒动效)记录了不同组件如何保持一致。下次改组件，先问自己两个问题。

**用户此刻要做什么？删掉这一项，会失去哪种判断、操作或反馈？**

## 第一轮　重建整库的视觉层级

### 从参考里提取规律

把[最初的参考视频](https://x.com/uixmat/status/2131453631371334139)停在三个时刻。操作前，视线先落在哪里？操作中，哪个变化回应了手势？停下来后，读数还清楚吗？

在 [TrendChart](../src/components/TrendChart.tsx) 里，先突出本期总量和实线，用虚线表示上期，网格退到背景。点阵沿数据轮廓短暂扫过，停下后仍能读出趋势。切换主题，主次关系保持一致。

| 深色 | 浅色 |
| --- | --- |
| [![深色入场，彩色点阵沿曲线扫过](media/trend-dark-reveal.png)](media/trend-dark-reveal.png) | [![浅色入场，点阵保持在曲线下方](media/trend-light-reveal.png)](media/trend-light-reveal.png) |
| [![深色趋势图，主线为实线，上期为虚线](media/trend-dark.png)](media/trend-dark.png) | [![浅色趋势图，保留主线、对比线和网格的层级](media/trend-light.png)](media/trend-light.png) |

第一排取自入场动画第 660 毫秒，第二排是停稳后的效果。图中为 Studio 示例数据。曲线可以平滑，峰谷仍要落在采样点上，缺失区间留空。检查时用一组含空值和急转折的数据对照[绘图逻辑](../src/utils/chart.ts)和[路径测试](../tests/chart-paths.test.ts)。

### 先改共享底色，再看单个控件

这次重设计明确舍弃了原来的暖灰底色。深色用偏冷的石墨色，浅色用冷白。先在[主题变量](../src/styles/tokens.css)里区分外壳、工作区、面板和凹槽，再决定哪里需要描边。逐张卡片补背景会让旧底色在弹层、输入框和悬停态里重新出现。

- **层级靠明度、留白和字重。** 先用间距分组，控件边界仍难辨认时再加细线或内阴影。小控件收紧圆角，大容器留出内距。
- **操作有统一的重点色。** 主操作沿用 `--accent`，强调文字用 `--accent-ink`，实色按钮上的文字用 `--ink-on-accent`。成功、警告、危险留给真实状态。比较同一用途的图标时，先看轮廓、线宽、尺寸和对齐。
- **内容保留必要的对比。** 数据系列用 `--viz-*` 区分，配合线型、读数或标签。TrendChart 的蓝青渐变、深色预览和短暂的彩色点阵属于图表。它们不决定其他按钮的颜色。媒体、取色工具和插画也保留自身色彩。
- **用相同内容对照两套主题。** 看最淡的说明、选中态和焦点环是否清楚。媒体预览保留深色衬底，单独检查画面上的文字和按钮。

### 用同一张图检查风格变化

先选一个已经认可的组件做对照。改共享样式时，为 [TrendChart](../src/components/TrendChart.tsx) 固定示例数据、尺寸和主题，分别看目录预览与 Stage。截取点阵经过曲线和完全停稳的两帧，对照图面与外框、实线与虚线、终点与网格。移动端同时检查文字和图例。对比像素前，先对齐组件的起始位置，避免页面布局的半像素偏移干扰判断。

点云的流畅感单独评审。暂停再播放，跟踪一小片点的轨迹和明暗变化。相邻的点应保持连续的结构，减弱动态后轮廓仍可辨认。换配色不能解决帧间跳动。

### 在三个尺度上看同一个组件

在[组件总览](../src/studio/LibraryIndex.tsx)并排看密度和主次，在 Stage 单独操作，再放进组合或页面检查重复信息。例如在 [Agent Run](../src/screens/AgentRun.tsx) 里，选择一个步骤就能定位对应的追踪记录，输出只需展示一次。单看每张卡片，很难发现整页在重复讲同一件事。

## 第二轮　逐个检查操作和文字

### 每个入口都要有明确结果

- **当前决策需要的，留在眼前。** [ApprovalCard](../src/components/ApprovalCard.tsx) 在决策前保留对象、风险和可用操作。提交中给出进度反馈，防止重复提交，决定后显示结果。
- **依赖状态的，按需出现。** 滑块改值后才显示复位。有可比较的上期数据时，趋势图才提供比较开关。
- **低频操作，收在附近。** [AgentPlan](../src/components/AgentPlan.tsx) 将排序和删除放到步骤菜单，保留键盘调整顺序的能力。
- **无法产生结果的，移除入口。** [MessageActions](../src/components/MessageActions.tsx) 没接入反馈回调时不显示投票按钮。展示用的徽标不抢焦点。

[RevisionStack](../src/components/RevisionStack.tsx) 原来在每条旧记录旁都放了 `Restore`。把浏览和恢复分开后，只有选中的旧版旁边才出现 `Restore`。正在使用的版本保留 `Current`，直到用户点下恢复。

[![版本历史调整前每条旧记录都有恢复按钮，调整后浏览当前版本时仅标记当前项](media/revision-stack-comparison.png)](media/revision-stack-comparison.png)

保留下来的操作要验证实际结果。例如在 [AudioTrackChip](../src/components/AudioTrackChip.tsx) 里暂停播放，拖到波形中点，核对音频元素的 `currentTime` 是否也到了时长的一半。这样能发现进度条移动了、音频却仍停在原处的问题。

### 删文案时保留决策依据

先遮住一句话，再试着完成任务。删掉复述标题、解释显而易见操作的句子。影响授权范围、费用、不可逆后果和错误恢复的信息要留在做决定的地方。

[PromptLibrary](../src/components/PromptLibrary.tsx) 让人直接在句子里填变量，聚焦时再给提示。[AiAnswer](../src/components/AiAnswer.tsx) 把相邻引用编号排在一起，每个来源仍能单独打开。精简可见文字后，再核对图标按钮的无障碍名称、键盘焦点和触屏入口。

### Badge　框放得下，字也要完整

[Badge](../src/components/Badge.tsx) 的 `Running` 看起来居中，`g` 的尾部却被截平。文本行高只有一倍字号，横向省略用的 `truncate` 同时会隐藏垂直溢出。只给外框加高，内层依然裁字。

<a href="media/badge.png"><img src="media/badge.png" alt="Running 局部放大。左侧 g 的下缘被截平，右侧尾部完整。" width="472"></a>

保留横向省略，给文字留足行高，单行徽标用最小高度。复测时等字体加载完成，在两倍像素密度下，截取同一位置的 `Running`，临时解除文字层的裁切再截一次。两张图应一致。再用含 `g`、`p`、`y` 的长标签检查窄容器里的省略号。

### PrecisionSlider　区分点阵和刻度

[![滑块调整前后对照。右侧点阵更细，刻度更疏，指针与填充边缘对齐。](media/precision-slider-comparison.png)](media/precision-slider-comparison.png)

- **静止时看数值。** 滑块、进度条和 StatCard 共用[两层错开的细点](../src/index.css)。统计图的点阵遮罩放在 SVG 视口上，避免圆点随数据路径横向拉伸。滑块上的点阵固定在轨道上，刻度只标可选的值。刻度过密时，按步长的整数倍拉开间距。
- **拖动时看指针是否跟手。** [指针和填充](../src/components/PrecisionSlider.tsx)共用一个位置值，底层颗粒对齐刻度，上层颗粒根据拖动速度错开。检查[轨道样式](../src/index.css)时，避免给水平位置再加过渡，否则指针会落后于填充。
- **松手后看收尾。** 数值落在有效步长上，颗粒回位。开启减少动态效果后，关闭入场和拖动时的附加动效，按 `End` 应立即到达最大值。

对照[深浅主题拖动取帧](media/precision-slider.mp4)，试着慢拖、快拖、反向拖动。聚焦滑块后用方向键微调，按 `R` 复位。窄屏再点刻度和复位按钮的边缘，确认没有触发相邻操作。

### Creative　让动效有主次

参考 [React Bits](https://github.com/DavidHDev/react-bits) 的陈列节奏，把文字、图像和细线画面穿插排列。相邻预览统一标题基线和边框。预览里已有纹理时，收起底部的点阵。进入舞台才出现需要操作的选项。

- **远看轮廓，近看颗粒。** 缩到目录卡片大小，球面转折、波峰、笔画和行星环仍要清楚。单个字符小到无法辨认时，直接用几何形状控制面积和方向。[粒子画笔](../src/utils/glyphs.ts)按像素覆盖率绘制，逐帧看细点移动时有没有抖动或闪烁。在普通、双倍和四倍像素密度下各检查一次。
- **让纹理跟着物体动。** 球面的细点跟随同一条曲线，短粒顺着波浪的斜率转向，微方块在文字边缘散开。试着把英文换成中文，检查细笔画和最后一个字。文字归位后应停止重绘。
- **保留字符的实际用途。** [图片转字符](../src/components/AsciiImage.tsx)在 96 列时直接显示字符，256 和 512 列时按原图亮度交错布点。三种密度下，选中和复制都应得到相应行宽的原文。检查空格、换行、反色和透明背景。
- **先确定光源。** 通行证上的月面和倒影共用一道银箔反射，卡面归位时反光也归位。帘幕靠叠片的间距和下缘的遮挡表现折叠。等高线的粗细跟随地图层级，坡度改变线间距。在明暗主题各看一次，检查亮部是否糊成一片。
- **再看收尾。** 试一次轻点、反向拖动、快速移出和窗口缩放。画布离开视口后停止绘制。开启动效再切回减少动态效果，应该回到同一张静帧。切换卡面时检查当前面的名称。系统减少动态效果后，键盘仍可完成同样的操作。

### General　检查实际输出

- **区分预览与确认。** 评分悬停可以试选，移开后恢复已确认分数。文件树沿上下方向键移动焦点时维持当前文档。多选过滤掉已选项时，计数仍包含它们。
- **核对原始数据。** 给代码块传入换行、缩进和标签。页面按纯文本展示，复制失败要能重试。给裁剪器换图、放大、平移，检查导出 PNG 的尺寸和每个像素是否对得上原图选区。
- **测试极值和离开。** 分栏拖到两端再用键盘返回。时间段检查跨午夜、相同时间和清空一端。密码显示按钮可用键盘到达，焦点离开整个输入区后恢复遮挡。

## 品牌形状与颗粒动效

[![Studio 原封面、五张图库作品、帘幕、透镜、行星、月面、棱柱和波形的目录实拍。](media/studio-geometry.png)](media/studio-geometry.png)

### 颗粒如何构成形体

[EazyUI 标志](../src/studio/mark.svg)的三层斜切面留在目录封面。宽窄两版分别安排字标、图形与搜索框的位置。其他作品沿用深蓝、钴蓝、纸白的明暗关系，轮廓和运动由各自的内容决定。

先画出能认清的轮廓，再选一小块表面跟着它走。折叠时相邻的点挤在一起，远看连成亮面。展开时能看到点之间的空隙，透出后面一层。向里转时，这些点随表面缩短、变暗或被挡住。粒子可以穿过亮部、分开轮廓，也可以在暗部聚成一条线。位置跟着受力、遮挡或信号走。把画面分成左右两块，或沿每个形状的边缘撒点，都会让不同作品露出同一套模板。

遮住 [DepthGallery](../src/studio/stages/creative.tsx) 的标题做一次检查。拱廊的细粒从拱顶穿过一段立柱，折扇的疏密顺着每条折痕错开，三叶结的绳股在交叉处有前后遮挡。远山的每层山脊分别积聚颗粒，月蚀的暗面挡住了背后的光。把它们缩成目录里的五张小卡，仍应能辨出这五种形体。

- **操作**　沿用冷白、石墨和 `--accent`。表单、列表、按钮优先保证文字、选中态和焦点清楚。图解用同一套纸面和线宽，只有测量、定位等任务需要时才加专用网格。
- **数据**　延续 TrendChart 已确认的明暗与色彩对比。多系列由 `--viz-*`、线型与图例共同区分。品牌画面的蓝色不覆盖数据分类和风险提示。
- **图形**　用深蓝、钴蓝和纸白组织层次。一个画面选一种主形状。相邻预览出现同样的圆环、扫光或纹理时，先撤掉装饰，再看各自要表达的状态。

### 目录里的相邻关系

[目录编排](../src/studio/catalog.ts)按预览的形态与任务分组。先并排看深底画面、浅底点云和横向纹理，再依次看媒体、编辑、取色、时间、数据、对话、智能体、表单、控件、面板和反馈。组名只写一次。图表留出读数和时间轴需要的宽度，小控件收紧垂直留白。平板上较密集的控件成对排，手机上按相同顺序单列阅读。宽度不超过 368 像素时，当前分类名由页面标题展示，工具栏保留图标、选中态与读屏名称。总览仍显示 `All`，便于区分总览和单一分类。

新增卡片时先和左右两张一起看。若画面大小、底色或信息量相差太大，先调整相邻关系。目录顺序独立于侧栏的功能分类。用组名查找整组，再用分类和关键字缩小结果，检查有没有重复、遗漏、单张空行或多余的小标题。进入详情后改变窗口宽度再返回，焦点和视口都应回到刚才打开的卡片。

### 按用途构图

| 场景 | 构图取舍 | 实际操作后检查 |
| --- | --- | --- |
| 裁剪、取景、定位 | 三角开孔给平移提供参照。取景器把消失点放在竖框以内。镜片的瞳心落在示例焦点的横向 34%、纵向 52% 处 | 切到 1:1、16:9、9:16，确认要保留的部分还在。拖动焦点时检查两张小图 |
| 对比与分镜 | 对比图的线稿与成图共用每一层的坐标。时间轴、关键帧表和文件夹按同一组时刻取样 | 左右拖对比线，轮廓应接得上。关键帧转为竖版时让整个扇面转向，保留首尾 |
| 播放器 | 棱柱的三个面沿轴扭转，双环交错穿行，空心层板依次错开。预览和缩略图共用[投影和播放位置](../src/artwork/reel.ts) | 切换横竖画幅，核对主画面、轨道和悬浮放大框。暂停后拖动仍能定位 |
| 卡面与头像 | 月面倒影、扭转的折页各占卡面一侧，文字留在暗部。头像和附件缩减层数、加粗外轮廓 | 翻面时检查文字。头像缩到 24 像素确认可以分辨，加载失败后仍能看见缩写和状态 |
| 图解 | 激活的层板让出中央图标，五个来源对应五片带孔叶片，录音柱随振幅分成细粒 | 逐项切换，图标、文字、时间和连接关系始终可读。测量图、选择器等保留原本的信息层次 |

同一个人、文件或时间点跨视图时沿用同一素材。换了用途就重新决定主形、留白和裁切。用户上传的文件、传入的图像和视频按原内容展示。示例图片放在 Studio 层，避免把示例图设成通用控件的必选背景。

### 维护插图

- [图像用色和网点](../src/artwork/optics.ts)只用于插图。用 8 × 8 阈值矩阵安排网点时，先确定它所属的表面和方向。例如，扇骨的孔跟着扇骨转，行星的条带绕球体排。避免整幅图共用一道横向渐变或一张屏幕网纹。
- [动态粒子](../src/artwork/particles.ts)按小数坐标把能量分给相邻像素。每个点保留自己的编号，偏移随形体连续变化。检查相邻两帧，尤其留意折返、交叉、快速拖动和减速后的残影。
- 静态素材分为[图库](../scripts/artwork/gallery.mjs)、[媒体示例](../scripts/artwork/media.mjs)和[小图](../scripts/artwork/miniatures.mjs)。[绘制工具](../scripts/artwork/prints.mjs)负责颜料叠加，[导出脚本](../scripts/artwork/render.mjs)指定尺寸。运行 `node scripts/artwork/render.mjs` 生成 WebP，或用 `node scripts/artwork/render.mjs gallery/ember focus` 单独重绘。设置 `ARTWORK_DIR` 可另存对照。脚本使用本机 Chrome，支持 `CHROME_PATH`，保留两张首页原图。
- [矢量分镜](../src/artwork/film.ts)的刻纹归在叶片内部，线稿和成图共用轮廓与转轴。[自动测试](../tests/artwork.test.tsx)检查刻纹、对齐、分镜顺序和头像回退。按目录与舞台两种尺寸复看。32 像素的焦点小图应能看出瞳心，不能有闪动的细纹。

### 颗粒如何运动

[@AadiChowdhury7 的主题开关](https://x.com/AadiChowdhury7/status/2131671995515592874)用了抖色（dithering）。停在约 1.38 秒，暗蓝和橙色在等大的方格里交错。向前单步播放，留意颜色的分界如何穿过固定网格。每种颜色占据的格数在变，远看就有了连续过渡。再看 6.3 到 6.7 秒，圆钮先向左移动，轨道和背景稍后跟上。

在这条 2160 × 2160 的视频中，抽取 1.32、1.38、1.47、6.39、6.45 秒的画面，在上方背景沿横纵两向量取连续同色区域，最常见的单格边长约为 16 个视频像素。等比缩到 375 像素宽约为 2.8 像素。这个数只描述该视频。组件要按自己的显示尺寸试，尤其要检查缩略图里有没有出现抢眼的棋盘纹。

调整颗粒前，先保存深浅主题的静止画面。保留操作、状态、媒体和数据各自的配色。检查重点色时也看它覆盖了多大面积。把浅底轨道改成实色填充，或者给一整行选项染色，即使主题变量没变，第一眼看到的重点也会变。

对照入场、交互和停稳三帧。拖动位置和读数应直接响应，纹理可以稍晚收尾。看不出颗粒时先调间距、覆盖面积和轨迹，避免靠扫光补对比。多颗粒经过同一像素时按覆盖量混合。测试流畅度要分别记录实际绘制间隔和动效时长。

| 想表达的内容 | 适合的画法 | 暂停或松手后检查 |
| --- | --- | --- |
| [HalftoneSky](../src/components/HalftoneSky.tsx) 的云层明暗 | 固定网距，改变圆点覆盖面积，整体缓慢平移 | 云缘连续，同一片云里的点不随机闪烁 |
| [AsciiOrb](../src/components/AsciiOrb.tsx) 的语音状态 | 球面旋转时细粒沿截面滚动，外缘颗粒错开再聚拢 | 四种状态的轮廓可辨，改变宽度时转动不从头开始 |
| [AsciiWave](../src/components/AsciiWave.tsx) 的流向 | 短粒顺着波面切线转向，少量颗粒从浪尖抛出再落回 | 缩到目录大小仍能看清波峰 |
| [AuroraVeil](../src/components/AuroraVeil.tsx) 的折叠 | 细粒沿织线排列，褶皱挤紧成面，指针附近的线束松开 | 暂停在折返处也能看清一条线如何穿过亮面 |
| [ContourField](../src/artwork/terrain.ts) 的起伏 | 局部网点随地形的坡度和方向变化，次等高线断开时保留主线 | 指针离开后山脊自然收回，切到减少动态效果没有旧帧覆盖 |
| [LensText](../src/components/LensText.tsx) 的折射 | 细环和笔画一起进入透镜，镜内采样同一张底图 | 镜面经过字母时，笔画和孔隙一起形变 |
| [UsageMeter](../src/styles/charts.css) 的入场 | 同一段数据从疏点、密点、带孔的色面逐步填实，沿用各段原色 | 680 毫秒后移除遮罩，间隙、比例和读数清楚 |
| [SwitchField](../src/layout/Daylight.tsx) 的日夜示例 | 点击时圆盘先行，地平线稍后切换。拖动时画面跟手 | 释放后再提交主题，普通开关保持原样 |
| [AsciiImage](../src/components/AsciiImage.tsx) 的图像预览 | 目录里先显现高光，再补阴影细节 | 详情页直接显示静态结果，切换列数时仍可选取和复制 |

[![用量环在约 117、200、283 和 700 毫秒的四帧。读数保持不动，弧头从细点过渡为实色。](media/usage-meter-reveal.png)](media/usage-meter-reveal.png)

[查看深浅主题并排的动效](media/usage-meter-reveal.mp4)。图和视频按 Chrome 中的动画时间取帧。切换账期时先核对读数，再看圆弧如何长出。开启减少动态效果时应直接得到末帧，切换账期和选择图例仍然有效。

### 分栏里放什么

[SplitPane 示例](../src/studio/stages/general.tsx)左侧只留标题和语音状态，右侧在深蓝底上绘制随状态起伏的细粒波形，标题排在波形下方。拖住分隔线，细方格标出正在移动的边界，松手后只留细线和握柄。用 `Home`、`End` 把两边分别缩到最窄，再输入长标题、切换语音状态。检查分栏高度是否稳定，标题能否换行，控件是否仍然可达。语音预览属于示例，通用分栏继续接受调用方传入的任意内容。

## 第三轮　把偏离的表面收回同一套语言

这一轮对照目录和舞台，把仍像通用模板的表面收回颗粒与流形。操作、读数和状态色保持原样。

- **对话与思考**　[ChatStream](../src/components/ChatStream.tsx) 的助手标记和加载态改用 [PixelLoader](../src/components/PixelLoader.tsx)。[ThinkingTrace](../src/components/ThinkingTrace.tsx) 的当前步骤改用已有的 `live-mark` 细粒，不再向外扩雷达环。[ThinkingLoader](../src/components/ThinkingLoader.tsx) 的阶段条补上网点。
- **反馈与空态**　[NotificationStack](../src/components/NotificationStack.tsx) 右上角改成点阵、环轨和流形肋线。[EmptyState](../src/components/EmptyState.tsx)、[RecoveryState](../src/components/RecoveryState.tsx) 和 [FileDropzone](../src/components/FileDropzone.tsx) 加上坐标点阵，去掉虚线框。RecoveryState 舞台补回主次操作。等待结果的凹槽改用同一套点阵，不再画虚线。
- **加载与进度**　[Spinner](../src/components/Spinner.tsx)、按钮、徽标和各处进行中标记改成离散颗粒环，替换通用圆弧。[Progress](../src/components/Progress.tsx) 的填充补上网点，圆环改成一圈离散颗粒，不再画连续弧。[RunControls](../src/components/RunControls.tsx) 的上下文用量同样改成颗粒环。倒计时细条同样带上网点。[CopyButton](../src/components/CopyButton.tsx) 和 [MessageActions](../src/components/MessageActions.tsx) 的进行中状态改用同一套颗粒环。
- **创作控件**　[BeatGrid](../src/components/BeatGrid.tsx) 按下的垫只保留强调色和网点，行与行靠标签区分。[BlendPad](../src/components/BlendPad.tsx) 仍用四角颜色表示混合，表面叠一层细粒，十字准线改成实线。[TasteDnaCard](../src/components/TasteDnaCard.tsx)、[ColorPicker](../src/components/ColorPicker.tsx)、[GradientEditor](../src/components/GradientEditor.tsx) 和 [ImagePalette](../src/components/ImagePalette.tsx) 的色块改用同一套网点。ColorPicker 的饱和度平面恢复铺满控件。
- **状态点与用量**　徽标、通知、追踪和版本轴上的状态点改成小方粒。[UsageMeter](../src/components/UsageMeter.tsx) 的堆叠条和限额条补上网点。用量环仍按数据系列着色，入场从疏点填到色面。

## 第四轮　把仍像通用控件的定位件收回同一套语言

这一轮对照舞台，把还在用圆形滑块、圆形定位针和圆形步骤盘的表面收回颗粒与流形。单选、开关、圆形头像和胶囊导航保持原样。

- **定位与滑块**　[ColorPicker](../src/components/ColorPicker.tsx) 和 [BlendPad](../src/components/BlendPad.tsx) 的 `.plane-pin` 改成小方定位件。[FocalPoint](../src/components/FocalPoint.tsx) 仍用圆形镜片标出瞳心。色相条滑块改成小方粒。[ImageCropper](../src/components/ImageCropper.tsx) 的缩放滑块和 [GradientEditor](../src/components/GradientEditor.tsx) 的角度滑块改用与 [RangeSlider](../src/components/RangeSlider.tsx) 相同的机加工键帽。
- **步骤与状态**　[AgentPlan](../src/components/AgentPlan.tsx) 的步骤盘、[ThinkingTrace](../src/components/ThinkingTrace.tsx) 的步骤格、[BranchMap](../src/components/BranchMap.tsx) 的节点、[Avatar](../src/components/Avatar.tsx) 的状态点和日历今日标记改成小方粒。[SourceMap](../src/components/SourceMap.tsx) 的连线端点同样改成方粒。
- **发送与播放**　[PromptBox](../src/components/PromptBox.tsx) 和 [ChatStream](../src/components/ChatStream.tsx) 的发送键改成与 [TactileButton](../src/components/TactileButton.tsx) 相同的圆角方键。[BeforeAfterCurtain](../src/components/BeforeAfterCurtain.tsx)、[AudioTrackChip](../src/components/AudioTrackChip.tsx) 和 [SquircleReelCard](../src/components/SquircleReelCard.tsx) 的播放握柄改成方键。波形柱改成细方粒。
- **舞台标本**　[Tooltip](../src/components/Tooltip.tsx) 舞台补上静态提示面。[CopyButton](../src/components/CopyButton.tsx) 舞台改成复制一条真实样式声明。[PinInput](../src/components/PinInput.tsx) 空格补上坐标点阵。[ModelDuel](../src/components/ModelDuel.tsx) 的选项井补上同一套点阵。

## 第五轮　收回仍偏离的定位件、计数和标本

这一轮对照舞台实拍，把还像通用模板的表面收回颗粒与流形。单选、开关、圆形头像和镜片准星保持原样。

- **取色定位**　[ColorPicker](../src/components/ColorPicker.tsx) 和 [BlendPad](../src/components/BlendPad.tsx) 的定位针改成更小圆角的方键，并加上内框。[FocalPoint](../src/components/FocalPoint.tsx) 仍用圆形镜片。色相条滑块改成带握齿的竖向键帽，轨道两端收成小圆角。
- **进度与计数**　[RenderPipelineBar](../src/components/RenderPipelineBar.tsx) 的进行中填充改回单一数据色并保留网点，去掉彩虹渐变。[Badge](../src/components/Badge.tsx) 的纯计数改成小方粒。
- **评分与时钟**　[Rating](../src/components/Rating.tsx) 改用五枚机加工方粒，选中后填强调色和网点。读屏名称仍用 `1 star` / `N stars`。[FlipClock](../src/components/FlipClock.tsx) 的冒号改成两枚方粒。
- **操作与标本**　[UsageMeter](../src/components/UsageMeter.tsx) 的 Add credits 收成与 [TactileButton](../src/components/TactileButton.tsx) 相同的圆角方键。[ApprovalCard](../src/components/ApprovalCard.tsx) 的 Always allow 勾选框收紧圆角。[Dialog](../src/components/Dialog.tsx) 舞台在入口下方补上对话框本体的静态标本，真实弹层仍由 Rename 打开。

## 第六轮　收回仍像通用胶囊的进度轨和圆形状态标

这一轮对照舞台实拍，把还在用胶囊进度轨、圆形完成标和圆形缓动端点的表面收回颗粒与流形。单选、开关、圆形头像、镜片准星和用量环保持原样。

- **进度与用量**　[Progress](../src/components/Progress.tsx)、[RenderPipelineBar](../src/components/RenderPipelineBar.tsx)、[ExportSheet](../src/components/ExportSheet.tsx)、[UsageMeter](../src/components/UsageMeter.tsx) 和 [UsageDashboard](../src/screens/UsageDashboard.tsx) 的线性轨道改成 2–3px 机加工圆角，去掉 `rounded-full` 胶囊端。堆叠用量条两端同样收紧。
- **状态标**　[AgentTree](../src/components/AgentTree.tsx)、[TraceWaterfall](../src/components/TraceWaterfall.tsx)、[ToolCallCard](../src/components/ToolCallCard.tsx)、[AgentPlan](../src/components/AgentPlan.tsx)、[ApprovalCard](../src/components/ApprovalCard.tsx) 和 [ApprovalInbox](../src/screens/ApprovalInbox.tsx) 的完成/失败改用 Check 与 X，不再套圆形 CheckCircle / XCircle。[InlineAlert](../src/components/InlineAlert.tsx)、表单错误和按钮失败态改用 Warning 三角，不再用圆形感叹号。
- **曲线与标本**　[TasteDnaCard](../src/components/TasteDnaCard.tsx) 的缓动端点、游标和光晕改成小方粒。Skeleton 舞台的 Recent runs 改用方形头像，占位块跟着收成同样的方角。选中轨和 Tabs 底线改成 1px 方角，不再用胶囊端。

## 下次评审清单

- [ ] **配色复核**　同一数据、同一主题下，比较入场前后与减少动态效果时的画面。原来用于区分数据的颜色是否保留？重点色覆盖的区域是否扩大？
- [ ] **横向对照**　相同操作的图标和重点色是否一致？数据系列、状态和媒体内容还保留了原有的区分吗？
- [ ] **辨识度**　把相邻三张预览缩小并遮住标题，能否说出各自的轮廓和反馈？可以删掉哪层纹理？
- [ ] **颗粒与形体**　旋转或拖动时，能否跟住表面的一小片点？亮面里的点怎样展开、经过转折、被下一层挡住？不同作品是否重复使用固定的方位或边框？
- [ ] **第一眼**　移开鼠标，等动画结束。深浅主题下，当前状态、主操作和必要风险都看得清吗？
- [ ] **逐项取舍**　每个入口触发什么结果？每行提示删掉后会漏掉什么？收起次要操作后，键盘和触屏还能到达吗？
- [ ] **走完操作**　正常、失败、取消和重试分别留下什么状态？例如撤销删除应恢复缩略图，关闭通知或等它到期则保持删除。
- [ ] **检查边界**　用窄屏、长文案、空数据、极值和中文输入法试一遍。检查字形、焦点去向、触控边缘和减少动态效果。
- [ ] **记录证据**　写清改动前的问题、保留或删减的理由、复现步骤、实测环境和未覆盖项。静态问题留同尺寸对照，跟手问题留操作录像。

### 如何复测

运行 `npm run dev`，在 Studio 里搜索组件名，进入 Stage 并选 `Live` 实际操作。状态预览适合对照外观。检查图表时等字体和入场动画结束再截图，过早截取可能只看到坐标轴。

开发时运行 `npm run check`，核对类型、[强制契约](../scripts/check-contract.mjs)和单元测试。交付前运行 `npm run verify`，包含上述检查、生产构建及以下验证。

- [视觉检查](../scripts/verify-visual.mjs)在真实 Chrome 里检查布局、状态变化和运行错误，仍需人工看字形与层级。
- [交互检查](../scripts/verify-interactions.mjs)中的 `badge:descenders`、`slider:tracking`、`slider:touch-areas` 和 `slider:reduced-motion` 覆盖上述裁切、跟手、触控和减少动态效果的案例。`slider:grain` 和 `stat-card:grain` 检查网点遮罩，`context-window:spacing` 检查空格占位。`usage-meter:reveal` 检查切换账期时的遮罩和退场。`split-pane:touch` 与 `split-pane:preview` 检查分栏边界、标题和语音状态联动。
- 用 `library:jump-to-collection` 和 `history:catalog-reflow` 检查分组跳转和返回位置。`library:mobile-toolbar` 检查窄屏工具栏和清空搜索按钮的点击范围。`library:contour-preview` 检查取消和恢复动画，`compose:seek` 检查暂停后的定位。测流畅度时让多张预览同时出现在视口，分别统计浏览器回调和每张画布的实际更新次数。[等高线预览](../src/components/ContourField.tsx)只保留最新一次待绘制的位置，后台线程不可用时沿用同一投影在主线程绘制。
- [触控范围检查](../scripts/verify-hit-targets.mjs)要求宽高都达到 24 CSS 像素，建议达到 44。密集排列时还要点按边缘，检查有无误触。
- [性能检查](../scripts/verify-performance.mjs)关注构建产物大小、按需加载和切换页面后的缓存复用。

报告时区分 Chrome 桌面 1440 × 900 和移动触控模拟 375 × 812。原生 Safari、实体手机和屏幕阅读器按实际测试情况单独报告。

<details>
<summary>本轮视觉参考</summary>

[原始视频](https://x.com/uixmat/status/2131453631371334139) · [affectUI](https://affectui.com) · [horizonx](https://horizonx.so) · [Libraries.dev](https://libraries.dev) · [bencho](https://bencho.dev) · [boardui](https://boardui.com) · [beui](https://beui.dev) · [transitions](https://transitions.dev) · [uiarc](https://uiarc.dev) · [kobra](https://kobra.systems) · [evilcharts](https://evilcharts.com)

</details>
