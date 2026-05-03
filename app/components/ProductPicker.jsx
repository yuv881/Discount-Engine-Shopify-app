import { useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import { Button, ResourceList, ResourceItem, Thumbnail, Text, BlockStack, InlineStack, Box, Icon } from "@shopify/polaris";
import { ImageIcon, DeleteIcon } from "@shopify/polaris-icons";

export default function ProductPicker({ selectedProducts: externalSelected, setSelectedProducts: setExternalSelected }) {
    const shopify = useAppBridge();
    const [localSelected, setLocalSelected] = useState([]);

    const selectedProducts = externalSelected || localSelected;
    const setSelectedProducts = setExternalSelected || setLocalSelected;

    const openPicker = async () => {
        const selection = await shopify.resourcePicker({
            type: "product",
            multiple: true,
            action: "select", // or "add"
        });

        if (selection) {
            setSelectedProducts(selection);
        }
    };

    const removeProduct = (id) => {
        setSelectedProducts(selectedProducts.filter((p) => p.id !== id));
    };

    return (
        <BlockStack gap="400">
            <InlineStack align="space-between" blockAlign="center">
                <Button onClick={openPicker}>Select Products</Button>
            </InlineStack>

            {selectedProducts.length > 0 ? (
                <Box borderBlockStartWidth="025" borderColor="border-secondary">
                    <ResourceList
                        resourceName={{ singular: "product", plural: "products" }}
                        items={selectedProducts}
                        renderItem={(product) => {
                            const { id, title, images } = product;
                            const media = (
                                <Thumbnail
                                    source={images[0]?.originalSrc || images[0]?.src || ImageIcon}
                                    alt={title}
                                    size="small"
                                />
                            );

                            return (
                                <ResourceItem
                                    id={id}
                                    media={media}
                                    accessibilityLabel={`View details for ${title}`}
                                    onClick={() => { }}
                                >
                                    <InlineStack align="space-between" blockAlign="center">
                                        <Text variant="bodyMd" fontWeight="bold" as="span">
                                            {title}
                                        </Text>
                                        <Button
                                            variant="tertiary"
                                            tone="critical"
                                            onClick={() => removeProduct(id)}
                                        >
                                            <Icon source={DeleteIcon} />
                                        </Button>
                                    </InlineStack>
                                </ResourceItem>
                            );
                        }}
                    />
                </Box>
            ) : (
                <Box padding="400" background="bg-surface-secondary" borderRadius="200">
                    <BlockStack gap="200" align="center">
                        <Text as="p" tone="subdued" textAlign="center">
                            No products selected.
                        </Text>
                    </BlockStack>
                </Box>
            )}
        </BlockStack>
    );
}