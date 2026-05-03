import { Pagination as PolarisPagination, Box, InlineStack } from '@shopify/polaris';

function Pagination({ hasNext, hasPrevious, onNext, onPrevious }) {
    return (
        <Box padding="400">
            <InlineStack align="end">
                <PolarisPagination
                    hasPrevious={hasPrevious}
                    onPrevious={onPrevious}
                    hasNext={hasNext}
                    onNext={onNext}
                />
            </InlineStack>
        </Box>
    );
}

export default Pagination;