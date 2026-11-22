(function () {
  'use strict';

  var script = document.currentScript;
  var DATA_URL = (script && script.getAttribute('data-results')) || './assets/data/qivd_results.json';
  var LIB_SRC = 'https://cdn.jsdelivr.net/npm/chart.js@4.6.1/dist/chart.umd.min.js';
  var LIB_SRI = 'sha384-Emf5ZVIUiarAdhkgtqK+5/Z5qIvM6QoVrS+qAVtfyZVuD5lIHrac0me485+Antp0';
  var FONT = "'Noto Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

  var boxes = [].slice.call(document.querySelectorAll('[data-qv-chart]'));
  if (!boxes.length) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ANIMATION = reduceMotion ? false : { duration: 650 };

  var MODEL_COLORS = {
    'GPT-4o': '#e8590c',
    'Gemini-2.5-Flash': '#1c7ed6',
    'Qwen3-VL-8B': '#2f9e44',
    'Qwen2.5-VL-7B': '#c99700',
    'VideoLLaMA3-7B': '#0c8599',
    'VideoLLaMA2.1-7B-AV (fine-tuned)': '#7048e8',
    'VideoLLaMA2.1-7B-AV': '#d6336c',
    'VideoLLaMA2-72B': '#868e96'
  };
  var STATIC_TEMPORAL_COLORS = ['#1f77b4', '#d55e00'];
  var AUDIO_COLORS = ['#0072b2', '#d55e00', '#009e73', '#8a2be2'];
  var WHEN_COLORS = ['#1f78b4', '#d55e00', '#1b9e77', '#9467bd'];

  var loading = null;
  var rendered = new Map();
  var results = null;

  function loadAll() {
    if (loading) return loading;
    var lib = window.Chart ? Promise.resolve() : new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = LIB_SRC;
      s.integrity = LIB_SRI;
      s.crossOrigin = 'anonymous';
      s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Chart.js failed to load')); };
      document.head.appendChild(s);
    });
    var data = fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error(DATA_URL + ': ' + r.status);
      return r.json();
    });
    loading = Promise.all([lib, data]).then(function (r) {
      results = r[1];
      window.Chart.defaults.font.family = FONT;
      return results;
    });
    return loading;
  }

  function theme(el) {
    var cs = getComputedStyle(el);
    function v(name, fallback) { return (cs.getPropertyValue(name) || '').trim() || fallback; }
    return {
      text: v('--qv-text', '#1f2937'),
      muted: v('--qv-muted', '#5f6368'),
      grid: v('--qv-grid', 'rgba(31, 41, 55, 0.1)'),
      card: v('--qv-card', '#ffffff'),
      bad: v('--qv-bad', '#c92a2a')
    };
  }

  function alpha(hex, a) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return hex;
    return 'rgba(' + parseInt(m[1], 16) + ', ' + parseInt(m[2], 16) + ', ' + parseInt(m[3], 16) + ', ' + a + ')';
  }

  function pct(v, digits) { return v.toFixed(digits) + '%'; }

  function signed(v, digits) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(digits); }

  function lines(label) { return label.split(' '); }

  function hyphenated(label) {
    var out = [];
    label.split(' ').forEach(function (w) {
      if (w.indexOf('-') > 0) out.push(w.slice(0, w.indexOf('-') + 1), w.slice(w.indexOf('-') + 1));
      else if (w.length > 10) out.push(w.slice(0, 5) + '-', w.slice(5));
      else out.push(w);
    });
    return out;
  }

  function legend(t, small, position, pointStyle) {
    return {
      position: position,
      labels: {
        color: t.text,
        usePointStyle: true,
        pointStyle: pointStyle,
        boxWidth: 10,
        boxHeight: 10,
        padding: small ? 12 : 16,
        font: { size: 13 }
      },
      onHover: function (e) { e.native.target.style.cursor = 'pointer'; },
      onLeave: function (e) { e.native.target.style.cursor = ''; }
    };
  }

  function tooltip(callbacks, extra) {
    var t = {
      padding: 10,
      boxPadding: 4,
      usePointStyle: true,
      titleFont: { size: 13, weight: '600' },
      bodyFont: { size: 13 },
      footerFont: { size: 12, weight: '500' },
      callbacks: callbacks
    };
    for (var k in extra || {}) t[k] = extra[k];
    return t;
  }

  function valueScale(t, title) {
    return {
      min: 0,
      max: 100,
      ticks: { stepSize: 20, color: t.muted, font: { size: 12 } },
      grid: { color: t.grid },
      border: { display: false },
      title: { display: true, text: title, color: t.muted, font: { size: 12 } }
    };
  }

  function categoryScale(t, boldLast, count) {
    return {
      grid: { display: false },
      border: { color: t.grid },
      ticks: {
        color: t.text,
        autoSkip: false,
        maxRotation: 0,
        minRotation: 0,
        font: function (ctx) {
          return { size: 12, weight: boldLast && ctx.index === count - 1 ? '700' : '400' };
        }
      }
    };
  }

  var valueLabels = {
    id: 'qvValueLabels',
    afterDatasetsDraw: function (chart, args, opts) {
      if (!opts || !opts.display) return;
      var ctx = chart.ctx;
      var horizontal = chart.options.indexAxis === 'y';
      ctx.save();
      ctx.font = '600 ' + (opts.size || 11) + 'px ' + FONT;
      ctx.fillStyle = opts.color;
      chart.data.datasets.forEach(function (ds, di) {
        if (!chart.isDatasetVisible(di)) return;
        chart.getDatasetMeta(di).data.forEach(function (bar, i) {
          var text = ds.data[i].toFixed(1);
          if (horizontal) {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, bar.x + 4, bar.y);
          } else {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(text, bar.x, bar.y - 3);
          }
        });
      });
      ctx.restore();
    }
  };


  function modelStyle(s, t) {
    var human = s.label === 'Human';
    return { human: human, color: human ? t.text : (MODEL_COLORS[s.label] || t.muted) };
  }

  function dotPlot(data, t) {
    var cats = data.categories;
    return {
      type: 'line',
      data: {
        labels: cats.map(lines),
        datasets: data.radar.series.map(function (s) {
          var m = modelStyle(s, t);
          return {
            label: s.label,
            data: s.data,
            hidden: !!s.hidden,
            showLine: false,
            borderColor: m.color,
            backgroundColor: m.color,
            pointStyle: m.human ? 'rectRot' : 'circle',
            pointRadius: m.human ? 6 : 4.5,
            pointHoverRadius: 7,
            pointBorderColor: t.card,
            pointBorderWidth: 1
          };
        })
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: ANIMATION,
        interaction: { mode: 'index', intersect: false, axis: 'y' },
        scales: {
          x: valueScale(t, 'Correctness (%)'),
          y: {
            type: 'category',
            grid: { color: t.grid },
            border: { display: false },
            ticks: { color: t.text, autoSkip: false, font: { size: 12 } }
          }
        },
        plugins: {
          legend: legend(t, true, 'bottom', 'circle'),
          tooltip: tooltip({
            title: function (items) { return cats[items[0].dataIndex]; },
            label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + pct(ctx.parsed.x, 2); }
          }, { itemSort: function (a, b) { return b.parsed.x - a.parsed.x; } })
        }
      }
    };
  }

  var builders = {
    radar: function (data, box, t, mode) {
      if (mode === 'narrow') return dotPlot(data, t);
      var cats = data.categories;
      return {
        type: 'radar',
        data: {
          labels: cats.map(lines),
          datasets: data.radar.series.map(function (s) {
            var m = modelStyle(s, t);
            return {
              label: s.label,
              data: s.data,
              hidden: !!s.hidden,
              borderColor: m.color,
              backgroundColor: alpha(m.color, m.human ? 0.07 : 0.04),
              fill: m.human,
              borderWidth: m.human ? 2.5 : 2,
              borderDash: m.human ? [6, 4] : [],
              pointRadius: 3,
              pointHoverRadius: 6,
              pointBackgroundColor: m.color,
              pointBorderColor: t.card,
              pointBorderWidth: 1
            };
          })
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: ANIMATION,
          interaction: { mode: 'index', intersect: false },
          scales: {
            r: {
              min: 0,
              max: 100,
              ticks: { stepSize: 20, color: t.muted, backdropColor: alpha(t.card, 0.8), backdropPadding: 1, font: { size: 11 } },
              grid: { color: t.grid },
              angleLines: { color: t.grid },
              pointLabels: { color: t.text, padding: 8, font: { size: 13 } }
            }
          },
          plugins: {
            legend: legend(t, false, 'bottom', 'circle'),
            tooltip: tooltip({
              title: function (items) { return cats[items[0].dataIndex]; },
              label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + pct(ctx.parsed.r, 2); }
            }, { itemSort: function (a, b) { return b.parsed.r - a.parsed.r; } })
          }
        }
      };
    },

    staticTemporal: function (data, box, t, mode) {
      var d = data.staticTemporal;
      var horizontal = mode === 'h';
      var gaps = d.static.map(function (s, i) { return d.temporal[i] - s; });
      return {
        type: 'bar',
        data: {
          labels: d.labels.map(function (l, i) { return [l, 'gap ' + signed(gaps[i], 1)]; }),
          datasets: [
            { label: 'Static tasks', data: d.static, backgroundColor: STATIC_TEMPORAL_COLORS[0] },
            { label: 'Temporal tasks', data: d.temporal, backgroundColor: STATIC_TEMPORAL_COLORS[1] }
          ].map(function (ds) {
            ds.borderRadius = 3;
            ds.categoryPercentage = 0.72;
            ds.barPercentage = 0.92;
            ds.maxBarThickness = horizontal ? 16 : 48;
            return ds;
          })
        },
        plugins: [valueLabels],
        options: {
          indexAxis: horizontal ? 'y' : 'x',
          responsive: true,
          maintainAspectRatio: false,
          animation: ANIMATION,
          layout: { padding: { top: horizontal ? 0 : 6, right: horizontal ? 30 : 0 } },
          interaction: { mode: 'index', intersect: false, axis: horizontal ? 'y' : 'x' },
          scales: horizontal
            ? { x: valueScale(t, 'Correctness (%)'), y: categoryScale(t) }
            : { x: categoryScale(t), y: valueScale(t, 'Correctness (%)') },
          plugins: {
            legend: legend(t, horizontal, 'top', 'rectRounded'),
            qvValueLabels: { display: true, color: t.text, size: horizontal ? 11 : 12 },
            tooltip: tooltip({
              title: function (items) { return d.labels[items[0].dataIndex]; },
              label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + pct(ctx.parsed[horizontal ? 'x' : 'y'], 2); },
              footer: function (items) {
                return 'Temporal − static: ' + signed(gaps[items[0].dataIndex], 2) + ' points';
              }
            })
          }
        }
      };
    },

    audio: function (data, box, t, mode) {
      return groupedBars(data.audio, AUDIO_COLORS, 'Correctness (%)', t, mode);
    },

    whenToAnswer: function (data, box, t, mode) {
      return groupedBars(data.whenToAnswer, WHEN_COLORS, 'Accuracy (%)', t, mode);
    }
  };

  function groupedBars(spec, colors, axisTitle, t, mode) {
    var horizontal = mode === 'h';
    var n = spec.labels.length;
    return {
      type: 'bar',
      data: {
        labels: spec.labels.map(horizontal ? lines : hyphenated),
        datasets: spec.series.map(function (s, i) {
          return {
            label: s.label,
            data: s.data,
            backgroundColor: colors[i % colors.length],
            borderRadius: 2,
            categoryPercentage: 0.84,
            barPercentage: 0.92,
            maxBarThickness: horizontal ? 9 : 16
          };
        })
      },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true,
        maintainAspectRatio: false,
        animation: ANIMATION,
        interaction: { mode: 'index', intersect: false, axis: horizontal ? 'y' : 'x' },
        scales: horizontal
          ? { x: valueScale(t, axisTitle), y: categoryScale(t, true, n) }
          : { x: categoryScale(t, true, n), y: valueScale(t, axisTitle) },
        plugins: {
          legend: legend(t, horizontal, 'top', 'rectRounded'),
          tooltip: tooltip({
            title: function (items) { return spec.labels[items[0].dataIndex]; },
            label: function (ctx) {
              var digits = spec.digits == null ? 2 : spec.digits;
              return ' ' + ctx.dataset.label + ': ' + pct(ctx.parsed[horizontal ? 'x' : 'y'], digits);
            }
          })
        }
      }
    };
  }


  function modeFor(kind, box) {
    var w = box.clientWidth;
    if (kind === 'radar') return w < 560 ? 'narrow' : 'wide';
    if (kind === 'staticTemporal') return w < 560 ? 'h' : 'v';
    return w < 760 ? 'h' : 'v';
  }

  function sizeFor(kind, mode, data) {
    if (kind === 'radar') return mode === 'narrow' ? (data.categories.length * 38 + 230) + 'px' : '';
    if (mode !== 'h') return '';
    if (kind === 'staticTemporal') return (data.staticTemporal.labels.length * 58 + 110) + 'px';
    var spec = kind === 'audio' ? data.audio : data.whenToAnswer;
    return (spec.labels.length * (spec.series.length * 9 + 16) + 130) + 'px';
  }

  function render(box, force) {
    var kind = box.getAttribute('data-qv-chart');
    var mode = modeFor(kind, box);
    var prev = rendered.get(box);
    if (prev && prev.mode === mode && !force) return;
    var visibility = null;
    if (prev) {
      visibility = prev.chart.data.datasets.map(function (ds, i) { return prev.chart.isDatasetVisible(i); });
      prev.chart.destroy();
    }
    box.style.height = sizeFor(kind, mode, results);
    var cfg = builders[kind](results, box, theme(box), mode);
    if (visibility) cfg.data.datasets.forEach(function (ds, i) { ds.hidden = !visibility[i]; });
    var chart = new window.Chart(box.querySelector('canvas'), cfg);
    rendered.set(box, { chart: chart, mode: mode, kind: kind });
  }

  function fail(box, err) {
    box.classList.add('is-failed');
    if (window.console) console.warn(err);
  }

  function wireActions(box) {
    var card = box.closest('.qv-chart-card');
    if (!card) return;
    [].forEach.call(card.querySelectorAll('[data-qv-action]'), function (btn) {
      btn.addEventListener('click', function () {
        var r = rendered.get(box);
        if (!r) return;
        var defaults = results.radar.series;
        r.chart.data.datasets.forEach(function (ds, i) {
          var show = btn.getAttribute('data-qv-action') === 'all' ? true : !defaults[i].hidden;
          r.chart.setDatasetVisibility(i, show);
        });
        r.chart.update();
      });
    });
  }

  var drawObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      drawObserver.unobserve(e.target);
      loadAll().then(function () {
        render(e.target);
        wireActions(e.target);
      }).catch(function (err) { fail(e.target, err); });
    });
  }, { rootMargin: '150px 0px' });

  var warmObserver = new IntersectionObserver(function (entries) {
    if (entries.some(function (e) { return e.isIntersecting; })) {
      warmObserver.disconnect();
      loadAll().catch(function () {});
    }
  }, { rootMargin: '1200px 0px' });

  boxes.forEach(function (b) { drawObserver.observe(b); });
  warmObserver.observe(boxes[0]);

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      rendered.forEach(function (r, box) { render(box); });
    }, 150);
  });

  var scheme = window.matchMedia('(prefers-color-scheme: dark)');
  if (scheme.addEventListener) {
    scheme.addEventListener('change', function () {
      rendered.forEach(function (r, box) { render(box, true); });
    });
  }
})();
