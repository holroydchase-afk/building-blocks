import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, ButtonText } from '@/components/ui/button';
import { Input, InputField } from '@/components/ui/input';
import { Modal, ModalBackdrop, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { Select, SelectTrigger, SelectInput, SelectPortal, SelectBackdrop, SelectContent, SelectItem } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsTriggerText, TabsContent } from '@/components/ui/tabs';

export function Demo() {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Input><InputField accessibilityLabel="Name" placeholder="Name" /></Input>
      <Button accessibilityLabel="Open dialog" onPress={() => setOpen(true)}><ButtonText>Open</ButtonText></Button>
      <Select accessibilityLabel="Group">
        <SelectTrigger><SelectInput placeholder="Group" /></SelectTrigger>
        <SelectPortal><SelectBackdrop /><SelectContent>
          <SelectItem label="Family" value="f" /><SelectItem label="Friends" value="g" />
        </SelectContent></SelectPortal>
      </Select>
      <Tabs defaultValue="a">
        <TabsList><TabsTrigger value="a"><TabsTriggerText>One</TabsTriggerText></TabsTrigger>
        <TabsTrigger value="b"><TabsTriggerText>Two</TabsTriggerText></TabsTrigger></TabsList>
        <TabsContent value="a"><View /></TabsContent><TabsContent value="b"><View /></TabsContent>
      </Tabs>
      <Modal isOpen={open} onClose={() => setOpen(false)}>
        <ModalBackdrop /><ModalContent><ModalHeader /><ModalBody /><ModalFooter>
          <Button onPress={() => setOpen(false)}><ButtonText>Close</ButtonText></Button></ModalFooter></ModalContent>
      </Modal>
    </View>
  );
}
