import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  Alert,
  Button,
} from 'react-native';
import apiClient from '../api/client';
import ProductItem from '../components/ProductItem';
import ProductForm from '../components/ProductForm';

// Transforme une erreur Axios en message lisible
const getErrorMessage = (error) => {
  if (error.response) {
    return `Erreur serveur : ${error.response.status}`;
  }
  if (error.request) {
    return 'Erreur réseau : vérifiez votre connexion Internet.';
  }
  return 'Une erreur inattendue est survenue.';
};

export default function HomeScreen() {
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // READ
  const fetchProducts = async () => {
    try {
      setError(null);
      const response = await apiClient.get('/products?limit=10&select=title,price');
      setProducts(response.data.products);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchProducts();
      setLoading(false);
    })();
  }, []);

  // Pull-to-refresh
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProducts();
    setRefreshing(false);
  };

  // CREATE + UPDATE
  // DummyJSON simule les écritures : un produit créé n'existe pas vraiment
  // côté serveur. Les produits créés ici sont donc marqués `local`
  // et leurs modifications / suppressions restent locales.
  const handleFormSubmit = async (data) => {
    setSaving(true);
    try {
      if (selectedProduct) {
        if (selectedProduct.local) {
          setProducts((prev) =>
            prev.map((p) => (p.id === selectedProduct.id ? { ...p, ...data } : p))
          );
        } else {
          const res = await apiClient.put(`/products/${selectedProduct.id}`, data);
          setProducts((prev) =>
            prev.map((p) =>
              p.id === selectedProduct.id
                ? { ...p, title: res.data.title, price: res.data.price }
                : p
            )
          );
        }
        setSelectedProduct(null);
      } else {
        const res = await apiClient.post('/products/add', data);
        const newProduct = {
          ...res.data,
          id: `local-${Date.now()}`, // l'API renvoie toujours le même id
          local: true,
        };
        setProducts((prev) => [newProduct, ...prev]);
      }
      setError(null);
    } catch (err) {
      Alert.alert('Erreur', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // DELETE avec confirmation
  const handleDeleteProduct = (id) => {
    Alert.alert('Confirmation', 'Voulez-vous vraiment supprimer ce produit ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            const target = products.find((p) => p.id === id);
            if (target && !target.local) {
              await apiClient.delete(`/products/${id}`);
            }
            setProducts((prev) => prev.filter((p) => p.id !== id));
            if (selectedProduct && selectedProduct.id === id) {
              setSelectedProduct(null);
            }
          } catch (err) {
            Alert.alert('Erreur', getErrorMessage(err));
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0000ff" />
        <Text>Chargement des produits...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Gestion de Produits REST</Text>

      <ProductForm
        onSubmit={handleFormSubmit}
        onCancel={() => setSelectedProduct(null)}
        initialData={selectedProduct}
        disabled={saving}
      />

      {saving ? <ActivityIndicator style={styles.saving} /> : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Réessayer" onPress={onRefresh} />
        </View>
      ) : null}

      <FlatList
        data={products}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <ProductItem
            product={item}
            onEdit={setSelectedProduct}
            onDelete={handleDeleteProduct}
          />
        )}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#f5f5f5', paddingTop: 50 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  saving: { marginBottom: 10 },
  errorBox: { alignItems: 'center', marginBottom: 10 },
  errorText: { color: '#d9534f', marginBottom: 8 },
});