<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="not-found">
    <p class="not-found__code num">404</p>
    <p class="not-found__text">这个页面走丢了</p>
    <button class="btn btn--primary not-found__btn" type="button" @click="router.replace('/')">
      回到首页
    </button>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--sp-3);
  min-height: 70vh;
  padding: var(--sp-8);
  text-align: center;
}

/* 404 用「空心描边数字」而不是实心色块：
   描边字在这个风格里天然成立（整套设计都在描边），
   而且不会抢走下面按钮的注意力。 */
.not-found__code {
  font-size: 64px;
  font-weight: var(--fw-title);
  color: var(--accent);
  letter-spacing: -2px;
  line-height: 1;
  -webkit-text-stroke: 2.5px var(--ink);
  paint-order: stroke fill;
  text-shadow: 4px 4px 0 var(--ink);
}

.not-found__text {
  font-size: var(--fs-md);
  font-weight: var(--fw-strong);
  color: var(--text-2);
}

/* 外观来自全局 .btn，只补上边距 */
.not-found__btn {
  margin-top: var(--sp-3);
}
</style>
