import { WebView } from 'react-native-webview';

const STEP_BALL_HTML = `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <style>
    html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: transparent; }
    body { display: flex; align-items: center; justify-content: center; }
    canvas { width: 100%; height: 100%; display: block; }
  </style>
</head>
<body>
  <canvas id="step-ball" aria-label="Ball climbing coloured steps"></canvas>
  <script>
    (() => {
      const canvas = document.getElementById('step-ball');
      const context = canvas.getContext('2d');
      const colors = ['#D6E2F0', '#86C5A0', '#EEA245', '#EF6B6B', '#6B68A8'];
      let width;
      let height;
      let pixelRatio;

      function resize() {
        pixelRatio = window.devicePixelRatio || 1;
        width = Math.max(1, canvas.clientWidth);
        height = Math.max(1, canvas.clientHeight);
        canvas.width = width * pixelRatio;
        canvas.height = height * pixelRatio;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      }

      resize();
      window.addEventListener('resize', resize);

      const clamp = (value) => Math.max(0, Math.min(1, value));
      const ease = (value) => {
        const x = clamp(value);
        return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      };
      const loopDuration = 4800;
      const hopDuration = 600;
      const animationStart = 500;
      const hopStart = (step) => animationStart + step * hopDuration;
      const duration = (step) => step < 5 ? hopDuration : 900;
      const landingTime = (step) => hopStart(step) + duration(step);
      const dropStart = (step) => step === 0 ? hopStart(1) : landingTime(step);
      const animationEnd = hopStart(5) + duration(5);

      function stepOffset(index, time, stepHeight) {
        const lift = stepHeight * 0.35;
        const rise = ease((time - 700) / 450);
        const settle = ease((time - 1500 - index * 90) / 650);
        const drop = ease((time - dropStart(index) - 110) / 400);
        const press = Math.sin(Math.PI * clamp((time - dropStart(index)) / 240))
          * stepHeight * 0.14;
        return (lift * rise + index * stepHeight * settle - press) * (1 - drop);
      }

      function ballAt(time, geometry) {
        if (time < hopStart(0) || time >= animationEnd) return null;
        let step = 0;
        for (let index = 0; index <= 5; index += 1) {
          if (time >= hopStart(index)) step = index;
        }
        const top = (index) => geometry.baseY
          - geometry.lift
          - geometry.stepHeight * index
          - geometry.barHeight / 2
          - geometry.radius;
        const progress = clamp((time - hopStart(step)) / duration(step));
        const xStart = step === 0
          ? -geometry.radius * 3
          : geometry.center(step - 1);
        const xEnd = step < 5
          ? geometry.center(step)
          : geometry.width + geometry.radius * 3;
        const yStart = step === 0 ? top(0) - geometry.stepHeight * 1.2 : top(step - 1);
        const yEnd = step < 5
          ? top(step)
          : top(4) + geometry.stepHeight * 0.8;
        const jumpHeight = step === 0
          ? geometry.stepHeight * 0.9
          : geometry.stepHeight * (step < 5 ? 1.9 : 1.3);
        const edge = Math.min(progress, 1 - progress);
        return {
          x: xStart + (xEnd - xStart) * progress,
          y: yStart + (yEnd - yStart) * progress
            - 4 * progress * (1 - progress) * jumpHeight,
          color: colors[step === 0 ? 0 : step - 1],
          squash: step === 5 && progress > 0.5
            ? 0
            : Math.max(0, 1 - edge / 0.12),
        };
      }

      function drawBall(ball, radius) {
        const scaleX = 1 + 0.28 * ball.squash;
        const scaleY = 1 - 0.28 * ball.squash;
        context.fillStyle = ball.color;
        context.beginPath();
        context.ellipse(
          ball.x,
          ball.y + radius * (1 - scaleY),
          radius * scaleX,
          radius * scaleY,
          0,
          0,
          Math.PI * 2,
        );
        context.fill();
      }

      function draw(timestamp) {
        const time = timestamp % loopDuration;
        context.clearRect(0, 0, width, height);
        const margin = width * 0.06;
        const barWidth = (width - 2 * margin) / 5;
        const barHeight = Math.max(3, Math.min(7, barWidth * 0.16));
        const radius = Math.min(barWidth * 0.47, height * 0.12);
        const baseY = height * 0.84;
        const stepHeight = Math.max(
          1,
          Math.min(height * 0.16, (baseY - 2.8 * radius - barHeight - 6) / 5.75),
        );
        const lift = stepHeight * 0.35;
        const center = (index) => margin + barWidth * (index + 0.5);
        const geometry = {
          width,
          radius,
          barHeight,
          baseY,
          stepHeight,
          lift,
          center,
        };

        for (let index = 0; index < 5; index += 1) {
          const offset = stepOffset(index, time, stepHeight);
          context.fillStyle = colors[index];
          context.fillRect(
            margin + barWidth * index,
            baseY - offset - barHeight / 2,
            barWidth + 0.5,
            barHeight,
          );
        }

        const ball = ballAt(time, geometry);
        if (ball) drawBall(ball, radius);
        requestAnimationFrame(draw);
      }

      requestAnimationFrame(draw);
    })();
  </script>
</body>
</html>`;

export default function StepBallAnimation() {
  return (
    <WebView
      accessibilityLabel="Animated ball climbing coloured steps"
      allowsBackForwardNavigationGestures={false}
      javaScriptEnabled
      pointerEvents="none"
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      source={{ html: STEP_BALL_HTML }}
      style={{ width: 124, height: 112, backgroundColor: 'transparent' }}
    />
  );
}
