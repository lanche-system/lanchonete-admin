<script setup>
import { computed, onMounted, onBeforeUnmount, reactive, ref } from "vue";
import {
  Search,
  Plus,
  Pencil,
  Package,
  Star,
  Image as ImageIcon,
  X,
  Save,
  RefreshCw,
  Filter,
  Eye,
  EyeOff,
  Tags,
  Trash2,
  Link2,
  Upload,
  Link as LinkIcon,
  Box,
} from "lucide-vue-next";

import api from "../services/api";

// ==========================================
// PRODUTOS
// ==========================================

const products = ref([]);
const categories = ref([]);
const loading = ref(false);
const saving = ref(false);

const search = ref("");
const categoryFilter = ref("");
const statusFilter = ref("all");

const modalOpen = ref(false);
const editingId = ref(null);
const errorMessage = ref("");

const emptyForm = () => ({
  name: "",
  description: "",
  image: "",
  modelUrl: "",
  price: "",
  categoryId: "",
  isActive: true,
  isFeatured: false,
  hasVariants: false,
});

const form = reactive(emptyForm());

// ==========================================
// IMAGENS: URL OU ARQUIVO DO DISPOSITIVO
// ==========================================

const imageFileInput = ref(null);
const selectedImageFile = ref(null);
const selectedImagePreview = ref("");

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageBytes = 5 * 1024 * 1024;

const imagePreviewSrc = computed(() => {
  return selectedImagePreview.value || form.image;
});

function clearSelectedImage() {
  if (selectedImagePreview.value) {
    URL.revokeObjectURL(selectedImagePreview.value);
  }

  selectedImagePreview.value = "";
  selectedImageFile.value = null;

  if (imageFileInput.value) {
    imageFileInput.value.value = "";
  }
}

function openImagePicker() {
  imageFileInput.value?.click();
}

function onImageFileChange(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!allowedImageTypes.includes(file.type)) {
    errorMessage.value = "Selecione uma imagem JPG, PNG ou WebP.";
    event.target.value = "";
    return;
  }

  if (file.size > maxImageBytes) {
    errorMessage.value = "A imagem deve ter no máximo 5 MB.";
    event.target.value = "";
    return;
  }

  clearSelectedImage();

  selectedImageFile.value = file;
  selectedImagePreview.value = URL.createObjectURL(file);

  form.image = "";
  errorMessage.value = "";
}

function onImageUrlChange() {
  if (selectedImageFile.value) {
    clearSelectedImage();
  }
}

function removeProductImage() {
  clearSelectedImage();
  form.image = "";
}

async function uploadProductImage(file) {
  if (!(file instanceof File)) {
    throw new Error("Nenhum arquivo válido foi selecionado.");
  }

  const formData = new FormData();
  formData.append("file", file, file.name);

  try {
    const { data } = await api.post(
      "/uploads/images",
      formData,
      {
        headers: {
          "Content-Type": undefined,
        },
        transformRequest: [(data) => data],
      }
    );

    if (!data?.url) {
      throw new Error("A API não retornou a URL da imagem.");
    }

    return data.url;
  } catch (error) {
    console.error("Erro no upload:", {
      status: error.response?.status,
      response: error.response?.data,
    });

    throw error;
  }
}

// ==========================================
// MODELO 3D GLB
// ==========================================

const modelFileInput = ref(null);
const selectedModelFile = ref(null);

const maxModelBytes = 25 * 1024 * 1024;

function clearSelectedModel() {
  selectedModelFile.value = null;

  if (modelFileInput.value) {
    modelFileInput.value.value = "";
  }
}

function openModelPicker() {
  modelFileInput.value?.click();
}

function onModelFileChange(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension !== "glb") {
    errorMessage.value = "Selecione um modelo 3D no formato GLB.";
    event.target.value = "";
    return;
  }

  if (file.size > maxModelBytes) {
    errorMessage.value = "O modelo 3D deve ter no máximo 25 MB.";
    event.target.value = "";
    return;
  }

  clearSelectedModel();

  selectedModelFile.value = file;

  // O novo arquivo substituirá o modelo anterior ao salvar.
  form.modelUrl = "";

  errorMessage.value = "";
}

function onModelUrlChange() {
  if (selectedModelFile.value) {
    clearSelectedModel();
  }
}

function removeProductModel() {
  clearSelectedModel();
  form.modelUrl = "";
}

async function uploadProductModel(file) {
  if (!(file instanceof File)) {
    throw new Error("Nenhum modelo 3D válido foi selecionado.");
  }

  const formData = new FormData();
  formData.append("file", file, file.name);

  try {
    const { data } = await api.post(
      "/uploads/models",
      formData,
      {
        headers: {
          "Content-Type": undefined,
        },
        transformRequest: [(data) => data],
      }
    );

    if (!data?.url) {
      throw new Error("A API não retornou a URL do modelo 3D.");
    }

    return data.url;
  } catch (error) {
    console.error("Erro no upload do modelo 3D:", {
      status: error.response?.status,
      response: error.response?.data,
    });

    throw error;
  }
}

// ==========================================
// FILTROS E ESTATÍSTICAS
// ==========================================

const filteredProducts = computed(() => {
  return products.value.filter((product) => {
    const term = search.value.trim().toLowerCase();

    const matchesSearch =
      !term ||
      product.name?.toLowerCase().includes(term) ||
      product.category?.name?.toLowerCase().includes(term);

    const matchesCategory =
      !categoryFilter.value ||
      product.categoryId === categoryFilter.value;

    const matchesStatus =
      statusFilter.value === "all" ||
      (statusFilter.value === "active" && product.isActive) ||
      (statusFilter.value === "inactive" && !product.isActive);

    return matchesSearch && matchesCategory && matchesStatus;
  });
});

const activeCount = computed(
  () => products.value.filter((product) => product.isActive).length
);

const featuredCount = computed(
  () => products.value.filter((product) => product.isFeatured).length
);

const formatPrice = (value) =>
  Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

// ==========================================
// CARREGAMENTO
// ==========================================

async function loadProducts() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const { data } = await api.get("/products/manage");
    products.value = data.data || [];
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível carregar os produtos.";
  } finally {
    loading.value = false;
  }
}

async function loadCategories() {
  try {
    const { data } = await api.get("/categories");
    categories.value = data.data || [];
  } catch (error) {
    console.error("Erro ao carregar categorias:", error);
  }
}

// ==========================================
// ADICIONAIS DOS PRODUTOS
// ==========================================

const availableAddons = ref([]);
const productAddons = ref([]);

const loadingProductAddons = ref(false);
const savingProductAddon = ref(false);

const addonForm = reactive({
  addonId: "",
  price: 0,
  isIncluded: false,
  isActive: true,
  minQuantity: 0,
  maxQuantity: 1,
});

const unlinkedAddons = computed(() => {
  const linkedIds = productAddons.value.map((item) => item.addonId);

  return availableAddons.value.filter(
    (addon) => !linkedIds.includes(addon.id)
  );
});

async function loadAvailableAddons() {
  try {
    const { data } = await api.get("/addons/manage");
    availableAddons.value = data.data || [];
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível carregar os adicionais.";
  }
}

async function loadProductAddons(productId) {
  loadingProductAddons.value = true;

  try {
    const { data } = await api.get(
      `/products/${productId}/addons/manage`
    );

    productAddons.value = (data.data || []).map((item) => ({
      ...item,
      price: Number(item.price),
      minQuantity: Number(item.minQuantity),
      maxQuantity: Number(item.maxQuantity),
    }));
  } catch (error) {
    productAddons.value = [];

    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível carregar os adicionais do produto.";
  } finally {
    loadingProductAddons.value = false;
  }
}

function resetAddonForm() {
  Object.assign(addonForm, {
    addonId: "",
    price: 0,
    isIncluded: false,
    isActive: true,
    minQuantity: 0,
    maxQuantity: 1,
  });
}

async function addProductAddon() {
  if (!editingId.value) return;

  if (!addonForm.addonId) {
    errorMessage.value = "Selecione um adicional.";
    return;
  }

  if (Number(addonForm.price) < 0) {
    errorMessage.value = "O preço não pode ser negativo.";
    return;
  }

  if (
    Number(addonForm.minQuantity) < 0 ||
    Number(addonForm.maxQuantity) < 1
  ) {
    errorMessage.value = "Informe limites de quantidade válidos.";
    return;
  }

  if (
    Number(addonForm.minQuantity) >
    Number(addonForm.maxQuantity)
  ) {
    errorMessage.value =
      "A quantidade mínima não pode ser maior que a máxima.";
    return;
  }

  savingProductAddon.value = true;
  errorMessage.value = "";

  try {
    await api.post(`/products/${editingId.value}/addons`, {
      addonId: addonForm.addonId,
      price: Number(addonForm.price),
      isIncluded: addonForm.isIncluded,
      isActive: addonForm.isActive,
      minQuantity: Number(addonForm.minQuantity),
      maxQuantity: Number(addonForm.maxQuantity),
    });

    resetAddonForm();
    await loadProductAddons(editingId.value);
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível vincular o adicional.";
  } finally {
    savingProductAddon.value = false;
  }
}

async function updateLinkedAddon(item) {
  if (Number(item.price) < 0) {
    errorMessage.value = "O preço não pode ser negativo.";
    return;
  }

  if (
    Number(item.minQuantity) < 0 ||
    Number(item.maxQuantity) < 1
  ) {
    errorMessage.value = "Informe limites de quantidade válidos.";
    return;
  }

  if (Number(item.minQuantity) > Number(item.maxQuantity)) {
    errorMessage.value =
      `A quantidade mínima de ${item.addon.name} não pode ser maior que a máxima.`;
    return;
  }

  savingProductAddon.value = true;
  errorMessage.value = "";

  try {
    await api.patch(
      `/products/${editingId.value}/addons/${item.addonId}`,
      {
        price: Number(item.price),
        isIncluded: item.isIncluded,
        isActive: item.isActive,
        minQuantity: Number(item.minQuantity),
        maxQuantity: Number(item.maxQuantity),
      }
    );

    await loadProductAddons(editingId.value);
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível atualizar o vínculo.";
  } finally {
    savingProductAddon.value = false;
  }
}

async function removeLinkedAddon(item) {
  const confirmed = window.confirm(
    `Deseja remover "${item.addon.name}" deste produto?`
  );

  if (!confirmed) return;

  savingProductAddon.value = true;
  errorMessage.value = "";

  try {
    await api.delete(
      `/products/${editingId.value}/addons/${item.addonId}`
    );

    await loadProductAddons(editingId.value);
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível remover o adicional.";
  } finally {
    savingProductAddon.value = false;
  }
}

// ==========================================
// MODAL DE PRODUTO
// ==========================================

function openCreateModal() {
  clearSelectedImage();
  clearSelectedModel();

  editingId.value = null;
  Object.assign(form, emptyForm());

  productAddons.value = [];
  resetAddonForm();

  errorMessage.value = "";
  modalOpen.value = true;
}

async function openEditModal(product) {
  clearSelectedImage();
  clearSelectedModel();

  editingId.value = product.id;
  errorMessage.value = "";

  Object.assign(form, {
    name: product.name || "",
    description: product.description || "",
    image: product.image || "",
    modelUrl: product.modelUrl || "",
    price: Number(product.price || 0),
    categoryId: product.categoryId || "",
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    hasVariants: product.hasVariants,
  });

  productAddons.value = [];
  resetAddonForm();

  modalOpen.value = true;

  await Promise.all([
    loadAvailableAddons(),
    loadProductAddons(product.id),
  ]);
}

async function saveProduct() {
  if (
    !form.name.trim() ||
    !form.categoryId ||
    form.price === "" ||
    form.price === null
  ) {
    errorMessage.value = "Preencha nome, preço e categoria.";
    return;
  }

  if (
    !Number.isFinite(Number(form.price)) ||
    Number(form.price) <= 0
  ) {
    errorMessage.value = "O preço precisa ser maior que zero.";
    return;
  }

  saving.value = true;
  errorMessage.value = "";

  try {
    // ======================================
    // UPLOAD DA IMAGEM
    // ======================================

    const imageUrl = selectedImageFile.value
      ? await uploadProductImage(selectedImageFile.value)
      : form.image.trim();

    // ======================================
    // UPLOAD DO MODELO 3D
    // ======================================

    const modelUrl = selectedModelFile.value
      ? await uploadProductModel(selectedModelFile.value)
      : form.modelUrl.trim();

    // ======================================
    // DADOS DO PRODUTO
    // ======================================

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      image: imageUrl || null,
      modelUrl: modelUrl || null,
      price: Number(form.price),
      categoryId: form.categoryId,
      isActive: form.isActive,
      isFeatured: form.isFeatured,
      hasVariants: form.hasVariants,
    };

    if (editingId.value) {
      await api.patch(`/products/${editingId.value}`, payload);
    } else {
      await api.post("/products", payload);
    }

    clearSelectedImage();
    clearSelectedModel();

    modalOpen.value = false;

    await loadProducts();
  } catch (error) {
    console.error("Erro ao salvar produto:", error);

    if (error.response?.status === 404) {
      errorMessage.value =
        "Não foi possível encontrar uma das rotas de upload ou produtos.";
    } else {
      errorMessage.value =
        error.response?.data?.message ||
        error.message ||
        "Não foi possível salvar o produto.";
    }
  } finally {
    saving.value = false;
  }
}

// ==========================================
// AÇÕES DOS PRODUTOS
// ==========================================

async function toggleActive(product) {
  const nextValue = !product.isActive;

  try {
    await api.patch(`/products/${product.id}`, {
      isActive: nextValue,
    });

    product.isActive = nextValue;
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível alterar a situação.";
  }
}

async function toggleFeatured(product) {
  const nextValue = !product.isFeatured;

  try {
    await api.patch(`/products/${product.id}`, {
      isFeatured: nextValue,
    });

    product.isFeatured = nextValue;
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      "Não foi possível alterar o destaque.";
  }
}

function closeModal() {
  if (saving.value || savingProductAddon.value) return;

  clearSelectedImage();
  clearSelectedModel();

  modalOpen.value = false;
  errorMessage.value = "";
}

// ==========================================
// CICLO DE VIDA
// ==========================================

onMounted(async () => {
  await Promise.all([
    loadProducts(),
    loadCategories(),
  ]);
});

onBeforeUnmount(() => {
  clearSelectedImage();
  clearSelectedModel();
});
</script>

<template>
  <div class="products-page">

    <!-- CABEÇALHO -->

    <header class="page-heading">
      <div>
        <span class="page-eyebrow">CATÁLOGO</span>
        <h1>Produtos</h1>
        <p>Gerencie os produtos disponíveis no catálogo da lanchonete.</p>
      </div>

      <button class="primary-button" @click="openCreateModal">
        <Plus :size="18" />
        Novo produto
      </button>
    </header>

    <!-- ESTATÍSTICAS -->

    <div class="product-stats">

      <div class="product-stat-card">
        <div class="stat-icon">
          <Package :size="20" />
        </div>

        <div>
          <span>Total de produtos</span>
          <strong>{{ products.length }}</strong>
        </div>
      </div>

      <div class="product-stat-card">
        <div class="stat-icon green">
          <Eye :size="20" />
        </div>

        <div>
          <span>Produtos ativos</span>
          <strong>{{ activeCount }}</strong>
        </div>
      </div>

      <div class="product-stat-card">
        <div class="stat-icon yellow">
          <Star :size="20" />
        </div>

        <div>
          <span>Em destaque</span>
          <strong>{{ featuredCount }}</strong>
        </div>
      </div>

    </div>

    <!-- PESQUISA E FILTROS -->

    <div class="products-toolbar glass-panel">

      <div class="products-search">
        <Search :size="18" />

        <input v-model="search" type="text" placeholder="Buscar produto ou categoria..." />

        <button v-if="search" class="clear-search" @click="search = ''">
          <X :size="15" />
        </button>
      </div>

      <div class="products-filters">

        <div class="filter-control">
          <Filter :size="16" />

          <select v-model="categoryFilter">
            <option value="">Todas as categorias</option>

            <option v-for="category in categories" :key="category.id" :value="category.id">
              {{ category.name }}
            </option>
          </select>
        </div>

        <select v-model="statusFilter" class="status-filter">
          <option value="all">Todas as situações</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>

        <button class="icon-button" title="Atualizar" @click="loadProducts">
          <RefreshCw :size="17" />
        </button>

      </div>
    </div>

    <!-- ERROS -->

    <div v-if="errorMessage && !modalOpen" class="products-error">
      {{ errorMessage }}
    </div>

    <!-- CARREGAMENTO -->

    <div v-if="loading" class="products-loading">
      <RefreshCw :size="22" class="spin" />
      Carregando produtos...
    </div>

    <!-- LISTAGEM -->

    <div v-else-if="filteredProducts.length" class="products-grid">

      <article v-for="product in filteredProducts" :key="product.id" class="product-card glass-panel">

        <div class="product-image">

          <img v-if="product.image" :src="product.image" :alt="product.name" loading="lazy" />

          <div v-else class="product-image-placeholder">
            <ImageIcon :size="32" />
            <span>Sem imagem</span>
          </div>

          <span class="product-status" :class="product.isActive ? 'is-active' : 'is-inactive'">
            {{ product.isActive ? "Ativo" : "Inativo" }}
          </span>

          <button class="featured-button" :class="{ selected: product.isFeatured }"
            :title="product.isFeatured ? 'Remover destaque' : 'Destacar produto'" @click="toggleFeatured(product)">
            <Star :size="17" />
          </button>

          <span v-if="product.modelUrl" class="product-3d-indicator" title="Possui modelo 3D">
            <Box :size="14" />
            3D
          </span>

        </div>

        <div class="product-card-content">

          <div class="product-card-category">
            <Tags :size="13" />
            {{ product.category?.name || "Sem categoria" }}
          </div>

          <h3>{{ product.name }}</h3>

          <p class="product-description">
            {{ product.description || "Nenhuma descrição cadastrada." }}
          </p>

          <div class="product-card-footer">

            <strong>
              {{ formatPrice(product.price) }}
            </strong>

            <div class="product-actions">

              <button class="product-action-button" title="Editar produto e adicionais" @click="openEditModal(product)">
                <Pencil :size="16" />
              </button>

              <button class="product-action-button" :title="product.isActive ? 'Desativar produto' : 'Ativar produto'"
                @click="toggleActive(product)">
                <EyeOff v-if="product.isActive" :size="16" />
                <Eye v-else :size="16" />
              </button>

            </div>
          </div>

          <div v-if="product.hasVariants" class="product-extra-info">
            <span>Possui variações</span>
          </div>

        </div>
      </article>

    </div>

    <!-- ESTADO VAZIO -->

    <div v-else class="products-empty glass-panel">
      <Package :size="38" />

      <h3>Nenhum produto encontrado</h3>

      <p>
        {{
          products.length
            ? "Tente alterar os filtros ou a pesquisa."
            : "Cadastre o primeiro produto para começar."
        }}
      </p>

      <button class="primary-button" @click="openCreateModal">
        <Plus :size="17" />
        Cadastrar produto
      </button>
    </div>

    <!-- MODAL DE CADASTRO E EDIÇÃO -->

    <Teleport to="body">

      <div v-if="modalOpen" class="modal-overlay" @click.self="closeModal">

        <section class="product-modal glass-panel">

          <header class="product-modal-header">

            <div>
              <span class="page-eyebrow">CATÁLOGO</span>

              <h2>
                {{ editingId ? "Editar produto" : "Novo produto" }}
              </h2>

              <p>Preencha as informações do produto.</p>
            </div>

            <button class="icon-button" :disabled="saving || savingProductAddon" @click="closeModal">
              <X :size="19" />
            </button>

          </header>

          <form class="product-form" @submit.prevent="saveProduct">

            <!-- NOME -->

            <div class="form-field">
              <label for="product-name">
                Nome do produto *
              </label>

              <input id="product-name" v-model="form.name" type="text" maxlength="150" placeholder="Ex.: X-Bacon"
                required />
            </div>

            <!-- PREÇO E CATEGORIA -->

            <div class="form-row">

              <div class="form-field">
                <label for="product-price">
                  Preço (R$) *
                </label>

                <input id="product-price" v-model="form.price" type="number" min="0.01" step="0.01" placeholder="0,00"
                  required />
              </div>

              <div class="form-field">
                <label for="product-category">
                  Categoria *
                </label>

                <select id="product-category" v-model="form.categoryId" required>
                  <option value="" disabled>
                    Selecione
                  </option>

                  <option v-for="category in categories" :key="category.id" :value="category.id">
                    {{ category.name }}
                  </option>
                </select>
              </div>

            </div>

            <!-- DESCRIÇÃO -->

            <div class="form-field">
              <label for="product-description">
                Descrição
              </label>

              <textarea id="product-description" v-model="form.description" maxlength="2000" rows="3"
                placeholder="Descreva os detalhes do produto..." />
            </div>

            <!-- ===================================== -->
            <!-- IMAGEM POR URL OU DISPOSITIVO         -->
            <!-- ===================================== -->

            <div class="product-image-upload-section">

              <div class="form-field">
                <label for="product-image">
                  URL da imagem
                </label>

                <div class="image-url-field">
                  <LinkIcon :size="18" />

                  <input id="product-image" v-model="form.image" type="url" maxlength="1000"
                    placeholder="https://exemplo.com/imagem.jpg" @input="onImageUrlChange" />
                </div>
              </div>

              <div class="image-upload-divider">
                <span>OU</span>
              </div>

              <div class="form-field">

                <label>Imagem do dispositivo</label>

                <input ref="imageFileInput" type="file" accept="image/jpeg,image/png,image/webp" style="display: none"
                  @change="onImageFileChange" />

                <button type="button" class="secondary-button image-upload-button" :disabled="saving"
                  @click="openImagePicker">
                  <Upload :size="18" />
                  Selecionar imagem do dispositivo
                </button>

                <small class="image-upload-help">
                  JPG, PNG ou WebP. Tamanho máximo: 5 MB.
                </small>

                <small v-if="selectedImageFile" class="selected-image-name">
                  Arquivo selecionado:
                  {{ selectedImageFile.name }}
                </small>

              </div>

              <!-- PRÉVIA DA IMAGEM -->

              <div v-if="imagePreviewSrc" class="image-preview">
                <img :src="imagePreviewSrc" alt="Prévia do produto" />

                <span>Prévia da imagem</span>

                <button type="button" class="secondary-button" :disabled="saving" @click="removeProductImage">
                  <Trash2 :size="16" />
                  Remover imagem
                </button>
              </div>

            </div>

            <!-- ===================================== -->
            <!-- MODELO 3D GLB                        -->
            <!-- ===================================== -->

            <div class="product-model-upload-section">

              <div class="model-section-heading">
                <div class="model-heading-icon">
                  <Box :size="19" />
                </div>

                <div>
                  <strong>Modelo 3D do produto</strong>
                  <small>
                    Adicione um modelo interativo para o catálogo do cliente.
                  </small>
                </div>
              </div>

              <!-- URL DO MODELO -->

              <div class="form-field">
                <label for="product-model-url">
                  URL do modelo 3D
                </label>

                <div class="image-url-field">
                  <LinkIcon :size="18" />

                  <input id="product-model-url" v-model="form.modelUrl" type="url" maxlength="1000"
                    placeholder="https://exemplo.com/modelo.glb" @input="onModelUrlChange" />
                </div>
              </div>

              <div class="image-upload-divider">
                <span>OU</span>
              </div>

              <!-- ARQUIVO GLB -->

              <div class="form-field">

                <label>Arquivo GLB do dispositivo</label>

                <input ref="modelFileInput" type="file" accept=".glb,model/gltf-binary" style="display: none"
                  @change="onModelFileChange" />

                <button type="button" class="secondary-button image-upload-button" :disabled="saving"
                  @click="openModelPicker">
                  <Upload :size="18" />
                  Selecionar modelo 3D
                </button>

                <small class="image-upload-help">
                  Formato GLB. Tamanho máximo: 25 MB.
                </small>

                <small v-if="selectedModelFile" class="selected-image-name">
                  Arquivo selecionado:
                  {{ selectedModelFile.name }}
                </small>

              </div>

              <!-- MODELO VINCULADO OU SELECIONADO -->

              <div v-if="form.modelUrl || selectedModelFile" class="model-preview">

                <div class="model-preview-icon">
                  <Box :size="28" />
                </div>

                <div class="model-preview-info">

                  <strong>
                    {{
                      selectedModelFile
                        ? selectedModelFile.name
                        : "Modelo 3D cadastrado"
                    }}
                  </strong>

                  <small>
                    {{
                      selectedModelFile
                        ? "Aguardando envio ao Supabase"
                        : "Modelo vinculado ao produto"
                    }}
                  </small>

                </div>

                <button type="button" class="secondary-button model-remove-button" :disabled="saving"
                  @click="removeProductModel">
                  <Trash2 :size="16" />
                  Remover
                </button>

              </div>

              <p class="model-upload-description">
                O modelo 3D será exibido no catálogo do cliente quando
                estiver disponível. Caso não exista um modelo cadastrado,
                será utilizada a imagem convencional do produto.
              </p>

            </div>

            <!-- OPÇÕES DO PRODUTO -->

            <div class="product-options">

              <label class="switch-option">
                <input v-model="form.isActive" type="checkbox" />

                <span class="switch-track"></span>

                <span>
                  <strong>Produto ativo</strong>
                  <small>Disponível no catálogo</small>
                </span>
              </label>

              <label class="switch-option">
                <input v-model="form.isFeatured" type="checkbox" />

                <span class="switch-track"></span>

                <span>
                  <strong>Produto em destaque</strong>
                  <small>Dar maior visibilidade ao produto</small>
                </span>
              </label>

              <label class="switch-option">
                <input v-model="form.hasVariants" type="checkbox" />

                <span class="switch-track"></span>

                <span>
                  <strong>Possui variações</strong>
                  <small>Ex.: tamanhos ou opções diferentes</small>
                </span>
              </label>

            </div>

            <!-- ===================================== -->
            <!-- ADICIONAIS VINCULADOS                 -->
            <!-- ===================================== -->

            <section v-if="editingId" class="product-addons-section">

              <div class="product-addons-heading">

                <div>
                  <h3>
                    <Link2 :size="18" />
                    Adicionais do produto
                  </h3>

                  <p>
                    Configure os adicionais que o cliente poderá escolher.
                  </p>
                </div>

                <span class="addons-count">
                  {{ productAddons.length }}
                </span>

              </div>

              <!-- CARREGAMENTO DOS ADICIONAIS -->

              <div v-if="loadingProductAddons" class="addons-section-loading">
                <RefreshCw :size="18" class="spin" />
                Carregando adicionais...
              </div>

              <template v-else>

                <!-- ADICIONAIS EXISTENTES -->

                <div v-if="productAddons.length" class="linked-addons-list">

                  <article v-for="item in productAddons" :key="item.addonId" class="linked-addon-card">

                    <div class="linked-addon-heading">

                      <div>
                        <strong>
                          {{ item.addon.name }}
                        </strong>

                        <small>
                          {{ item.addon.description || "Sem descrição" }}
                        </small>
                      </div>

                      <button type="button" class="remove-addon-button" title="Remover vínculo"
                        :disabled="savingProductAddon" @click="removeLinkedAddon(item)">
                        <Trash2 :size="16" />
                      </button>

                    </div>

                    <div class="linked-addon-fields">

                      <div class="form-field">
                        <label>Preço (R$)</label>

                        <input v-model.number="item.price" type="number" min="0" step="0.01" />
                      </div>

                      <div class="form-field">
                        <label>Quantidade mínima</label>

                        <input v-model.number="item.minQuantity" type="number" min="0" step="1" />
                      </div>

                      <div class="form-field">
                        <label>Quantidade máxima</label>

                        <input v-model.number="item.maxQuantity" type="number" min="1" step="1" />
                      </div>

                    </div>

                    <div class="linked-addon-options">

                      <label>
                        <input v-model="item.isIncluded" type="checkbox" />
                        Incluso no produto
                      </label>

                      <label>
                        <input v-model="item.isActive" type="checkbox" />
                        Disponível neste produto
                      </label>

                    </div>

                    <button type="button" class="save-addon-button" :disabled="savingProductAddon"
                      @click="updateLinkedAddon(item)">
                      <Save :size="15" />
                      Salvar configurações
                    </button>

                  </article>

                </div>

                <div v-else class="no-linked-addons">
                  <Package :size="23" />
                  <span>
                    Nenhum adicional vinculado a este produto.
                  </span>
                </div>

                <!-- VINCULAR NOVO ADICIONAL -->

                <div class="add-addon-form">

                  <h4>Vincular novo adicional</h4>

                  <div class="form-field">
                    <label>Selecione o adicional</label>

                    <select v-model="addonForm.addonId">
                      <option value="">
                        Escolha um adicional...
                      </option>

                      <option v-for="addon in unlinkedAddons" :key="addon.id" :value="addon.id">
                        {{ addon.name }}
                      </option>
                    </select>
                  </div>

                  <div class="linked-addon-fields">

                    <div class="form-field">
                      <label>Preço (R$)</label>

                      <input v-model.number="addonForm.price" type="number" min="0" step="0.01" />
                    </div>

                    <div class="form-field">
                      <label>Quantidade mínima</label>

                      <input v-model.number="addonForm.minQuantity" type="number" min="0" step="1" />
                    </div>

                    <div class="form-field">
                      <label>Quantidade máxima</label>

                      <input v-model.number="addonForm.maxQuantity" type="number" min="1" step="1" />
                    </div>

                  </div>

                  <div class="linked-addon-options">

                    <label>
                      <input v-model="addonForm.isIncluded" type="checkbox" />
                      Incluso no produto
                    </label>

                    <label>
                      <input v-model="addonForm.isActive" type="checkbox" />
                      Disponível neste produto
                    </label>

                  </div>

                  <button type="button" class="add-addon-button" :disabled="savingProductAddon || !addonForm.addonId"
                    @click="addProductAddon">
                    <Plus :size="16" />
                    Vincular adicional
                  </button>

                  <p v-if="!unlinkedAddons.length" class="all-addons-linked">
                    Todos os adicionais cadastrados já estão vinculados
                    a este produto.
                  </p>

                </div>

              </template>

            </section>

            <!-- MENSAGENS DE ERRO -->

            <div v-if="errorMessage" class="products-error">
              {{ errorMessage }}
            </div>

            <!-- RODAPÉ -->

            <footer class="product-modal-footer">

              <button type="button" class="secondary-button" :disabled="saving || savingProductAddon"
                @click="closeModal">
                Cancelar
              </button>

              <button type="submit" class="primary-button" :disabled="saving || savingProductAddon">
                <Save v-if="!saving" :size="17" />

                <RefreshCw v-else :size="17" class="spin" />

                {{ saving ? "Salvando..." : "Salvar produto" }}
              </button>

            </footer>

          </form>

        </section>

      </div>

    </Teleport>

  </div>
</template>

<style scoped>
/* ==========================================
   UPLOAD DE IMAGENS
========================================== */

.product-image-upload-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.image-url-field {
  display: flex;
  align-items: center;
  gap: 10px;
}

.image-url-field input {
  flex: 1;
  min-width: 0;
}

.image-upload-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #8a8a8a;
  font-size: 12px;
  font-weight: 600;
}

.image-upload-divider::before,
.image-upload-divider::after {
  content: "";
  height: 1px;
  flex: 1;
  background: rgba(128, 128, 128, 0.25);
}

.image-upload-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
}

.image-upload-help,
.selected-image-name {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  opacity: 0.75;
  overflow-wrap: anywhere;
}

.image-preview {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.image-preview img {
  display: block;
  width: 100%;
  max-width: 320px;
  max-height: 240px;
  object-fit: contain;
  border-radius: 10px;
}

/* ==========================================
   MODELO 3D GLB
========================================== */

.product-model-upload-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 12px;
}

.model-section-heading {
  display: flex;
  align-items: center;
  gap: 12px;
}

.model-heading-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: 10px;
  background: rgba(128, 128, 128, 0.12);
}

.model-section-heading>div:last-child {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.model-section-heading strong {
  font-size: 14px;
}

.model-section-heading small {
  font-size: 12px;
  opacity: 0.7;
}

.product-model-upload-section .form-field label {
  display: flex;
  align-items: center;
  gap: 7px;
}

.model-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 10px;
  background: rgba(128, 128, 128, 0.08);
  flex-wrap: wrap;
}

.model-preview-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 10px;
  background: rgba(128, 128, 128, 0.15);
}

.model-preview-info {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}

.model-preview-info strong,
.model-preview-info small {
  overflow-wrap: anywhere;
}

.model-preview-info strong {
  font-size: 13px;
}

.model-preview-info small {
  opacity: 0.7;
  font-size: 12px;
}

.model-remove-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.model-upload-description {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.7;
}

/* ==========================================
   INDICADOR DE PRODUTO 3D
========================================== */

.product-image {
  position: relative;
}

.product-3d-indicator {
  position: absolute;
  bottom: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 9px;
  border-radius: 7px;
  background: rgba(20, 20, 20, 0.82);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  backdrop-filter: blur(8px);
}
</style>
