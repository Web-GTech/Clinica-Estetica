import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Scale, AlertTriangle, CheckCircle2, Plus, Pill, Syringe, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface PendingClient {
  id: string;
  client_id: string;
  status: string;
  is_surgical: boolean;
  clients: {
    full_name: string;
    phone: string;
  };
  queue: {
    id: string;
    queue_number: number;
    status: string;
  }[];
}

interface Medication {
  id: string;
  name: string;
  description: string;
  type: string;
  price: number;
}

interface SelectedItem {
  medication_id: string;
  name: string;
  type: string;
  quantity: number;
}

const Medicacao = () => {
  const [pendingClients, setPendingClients] = useState<PendingClient[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [procedures, setProcedures] = useState<Medication[]>([]);
  const [selectedService, setSelectedService] = useState<PendingClient | null>(null);
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showNewMedicationDialog, setShowNewMedicationDialog] = useState(false);
  const [newItemType, setNewItemType] = useState<"medication" | "procedure">("medication");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const [bioData, setBioData] = useState({
    weight_current: "",
    body_fat_percentage: "",
    muscle_mass: "",
    visceral_fat: "",
    height: "",
  });

  const [newMedication, setNewMedication] = useState({
    name: "",
    description: "",
    price: "",
  });

  useEffect(() => {
    fetchPendingClients();
    fetchMedications();
  }, []);

  const fetchPendingClients = async () => {
    const { data } = await supabase
      .from("services")
      .select(`
        *,
        clients (full_name, phone),
        queue (id, queue_number, status)
      `)
      .eq("status", "pending_bioimpedance")
      .order("service_date", { ascending: false });
    setPendingClients(data || []);
  };

  const callNextPatient = async () => {
    // Marcar senhas atuais como 'completed'
    await supabase.from("queue").update({ status: "completed" }).eq("status", "attending");

    // Pegar próxima senha
    const { data: nextQueue } = await supabase
      .from("queue")
      .select("*, services(*, clients(*))")
      .eq("status", "waiting")
      .eq("queue_date", new Date().toISOString().split('T')[0])
      .order("queue_number")
      .limit(1)
      .maybeSingle();

    if (nextQueue) {
      await supabase.from("queue").update({ 
        status: "attending",
        called_at: new Date().toISOString()
      }).eq("id", nextQueue.id);

      setSelectedService(nextQueue.services as any);
      
      toast({
        title: `Senha ${String(nextQueue.queue_number).padStart(3, '0')}`,
        description: `Chamando ${nextQueue.services.clients.full_name}`,
      });
    } else {
      toast({
        title: "Fila vazia",
        description: "Não há pacientes aguardando",
        variant: "destructive",
      });
    }
  };

  const fetchMedications = async () => {
    const { data } = await supabase.from("medications").select("*").order("name");
    if (data) {
      setMedications(data.filter((m) => m.type === "medication"));
      setProcedures(data.filter((m) => m.type === "procedure"));
    }
  };

  const handleSubmitBioimpedance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      toast({
        title: "Atenção",
        description: "Selecione ao menos uma medicação ou procedimento",
        variant: "destructive",
      });
      return;
    }
    setShowConfirmDialog(true);
  };

  const confirmSubmit = async () => {
    setLoading(true);
    try {
      if (!selectedService) return;

      const weight = parseFloat(bioData.weight_current);

      if (weight > 160) {
        toast({
          title: "Atenção: Peso acima de 160kg",
          description: "Cliente não deve realizar pesagem.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      const { data: previousBio } = await supabase
        .from("bioimpedance")
        .select("weight_current")
        .eq("client_id", selectedService.client_id)
        .order("measurement_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      await supabase.from("bioimpedance").insert({
        client_id: selectedService.client_id,
        weight_current: weight,
        weight_previous: previousBio?.weight_current || null,
        body_fat_percentage: bioData.body_fat_percentage ? parseFloat(bioData.body_fat_percentage) : null,
        muscle_mass: bioData.muscle_mass ? parseFloat(bioData.muscle_mass) : null,
        visceral_fat: bioData.visceral_fat ? parseFloat(bioData.visceral_fat) : null,
      });

      for (const item of selectedItems) {
        await supabase.from("service_items").insert({
          service_id: selectedService.id,
          medication_id: item.medication_id,
          quantity: item.quantity,
        });
      }

      await supabase.from("services").update({ status: "completed_bioimpedance" }).eq("id", selectedService.id);

      toast({
        title: "Sucesso!",
        description: "Bioimpedância e medicações registradas. Enviado para o Doutor.",
      });

      setBioData({ weight_current: "", body_fat_percentage: "", muscle_mass: "", visceral_fat: "", height: "" });
      setSelectedItems([]);
      setSelectedService(null);
      setShowConfirmDialog(false);
      fetchPendingClients();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const addItem = (type: "medication" | "procedure") => {
    const list = type === "medication" ? medications : procedures;
    if (list.length === 0) {
      toast({
        title: "Atenção",
        description: `Nenhum ${type === "medication" ? "medicamento" : "procedimento"} cadastrado`,
        variant: "destructive",
      });
      return;
    }

    const firstItem = list[0];
    setSelectedItems([
      ...selectedItems,
      {
        medication_id: firstItem.id,
        name: firstItem.name,
        type,
        quantity: 1,
      },
    ]);
  };

  const removeItem = (index: number) => {
    setSelectedItems(selectedItems.filter((_, i) => i !== index));
  };

  const updateItemQuantity = (index: number, quantity: number) => {
    const updated = [...selectedItems];
    updated[index].quantity = quantity;
    setSelectedItems(updated);
  };

  const updateItemMedication = (index: number, medicationId: string) => {
    const allItems = [...medications, ...procedures];
    const medication = allItems.find((m) => m.id === medicationId);
    if (medication) {
      const updated = [...selectedItems];
      updated[index].medication_id = medicationId;
      updated[index].name = medication.name;
      setSelectedItems(updated);
    }
  };

  const handleCreateMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await supabase.from("medications").insert({
        name: newMedication.name,
        description: newMedication.description,
        type: newItemType,
        price: parseFloat(newMedication.price),
      });

      toast({
        title: "Sucesso!",
        description: `${newItemType === "medication" ? "Medicamento" : "Procedimento"} cadastrado com sucesso.`,
      });

      setNewMedication({ name: "", description: "", price: "" });
      setShowNewMedicationDialog(false);
      await fetchMedications(); // Aguarda atualização da lista
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const weight = parseFloat(bioData.weight_current);
  const isOverWeight = weight > 160;

  return (
    <DashboardLayout title="Medicação">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 rounded-2xl w-full md:w-auto">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Na Fila</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">{pendingClients.length}</div>
            </CardContent>
          </Card>

          <Button onClick={callNextPatient} className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-xl h-14 px-8 text-lg w-full md:w-auto">
            <Scale className="mr-2 h-6 w-6" /> Chamar Próximo Paciente
          </Button>
        </div>

        {pendingClients.length === 0 ? (
          <Card className="p-12 text-center rounded-2xl bg-muted/30">
            <CheckCircle2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-lg text-muted-foreground">Nenhum cliente aguardando</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingClients.map((service) => (
              <Card key={service.id} className="hover:shadow-lg transition-all rounded-xl cursor-pointer" onClick={() => setSelectedService(service)}>
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {service.queue && service.queue[0] && (
                          <Badge variant="outline" className="text-lg font-bold px-3">
                            #{String(service.queue[0].queue_number).padStart(3, '0')}
                          </Badge>
                        )}
                        {service.is_surgical && <Badge variant="default">Cirúrgico</Badge>}
                      </div>
                      <h3 className="font-semibold text-lg">{service.clients.full_name}</h3>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{service.clients.phone}</p>
                  <Button className="w-full bg-gradient-to-r from-primary to-secondary rounded-xl" size="sm">
                    <Scale className="mr-2 h-4 w-4" /> Iniciar Atendimento
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={!!selectedService} onOpenChange={(open) => !open && setSelectedService(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle>Atendimento - {selectedService?.clients.full_name}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmitBioimpedance} className="space-y-6">
              {isOverWeight && (
                <div className="flex items-start gap-3 p-4 bg-warning/10 border border-warning rounded-xl">
                  <AlertTriangle className="h-5 w-5 text-warning flex-shrink-0" />
                  <p className="text-warning">Peso acima de 160kg - Não realizar pesagem!</p>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">Bioimpedância</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Peso Atual (kg) *</Label>
                    <Input type="number" step="0.1" value={bioData.weight_current} onChange={(e) => setBioData({ ...bioData, weight_current: e.target.value })} required />
                  </div>
                  <div>
                    <Label>Altura (cm) *</Label>
                    <Input type="number" step="0.1" value={bioData.height} onChange={(e) => setBioData({ ...bioData, height: e.target.value })} required />
                  </div>
                  <div>
                    <Label>% Gordura</Label>
                    <Input type="number" step="0.1" value={bioData.body_fat_percentage} onChange={(e) => setBioData({ ...bioData, body_fat_percentage: e.target.value })} />
                  </div>
                  <div>
                    <Label>Massa Muscular (kg)</Label>
                    <Input type="number" step="0.1" value={bioData.muscle_mass} onChange={(e) => setBioData({ ...bioData, muscle_mass: e.target.value })} />
                  </div>
                  <div>
                    <Label>Gordura Visceral</Label>
                    <Input type="number" step="0.1" value={bioData.visceral_fat} onChange={(e) => setBioData({ ...bioData, visceral_fat: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b pb-3 gap-3">
                  <h3 className="font-semibold text-lg">Medicações e Procedimentos</h3>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => addItem("medication")} variant="outline" className="rounded-xl">
                      <Pill className="h-4 w-4 mr-1" />
                      Med
                    </Button>
                    <Button type="button" size="sm" onClick={() => addItem("procedure")} variant="outline" className="rounded-xl">
                      <Syringe className="h-4 w-4 mr-1" />
                      Proc
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setShowNewMedicationDialog(true);
                        setNewItemType("medication");
                      }}
                      className="bg-primary rounded-xl"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Cadastrar
                    </Button>
                  </div>
                </div>

                {selectedItems.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">Nenhum item selecionado</p>
                ) : (
                  <div className="space-y-3">
                    {selectedItems.map((item, index) => (
                      <div key={index} className="flex gap-3 items-center p-3 bg-muted/50 rounded-xl">
                        <Badge variant={item.type === "medication" ? "default" : "secondary"}>{item.type === "medication" ? "Med" : "Proc"}</Badge>
                        <Select value={item.medication_id} onValueChange={(value) => updateItemMedication(index, value)}>
                          <SelectTrigger className="flex-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(item.type === "medication" ? medications : procedures).map((med) => (
                              <SelectItem key={med.id} value={med.id}>
                                {med.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input type="number" min="1" value={item.quantity} onChange={(e) => updateItemQuantity(index, parseInt(e.target.value) || 1)} className="w-20" />
                        <Button type="button" size="icon" variant="destructive" onClick={() => removeItem(index)}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 justify-end">
                <Button type="button" variant="outline" onClick={() => setSelectedService(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading || isOverWeight} className="bg-gradient-to-r from-primary to-secondary rounded-xl">
                  Confirmar e Enviar para Doutor
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <AlertDialogContent className="rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar Envio</AlertDialogTitle>
              <AlertDialogDescription>
                Você está prestes a enviar as seguintes informações para o doutor:
                <ul className="mt-3 space-y-1">
                  <li>• Bioimpedância completa</li>
                  <li>• {selectedItems.length} medicação/procedimento(s) selecionado(s)</li>
                </ul>
                Deseja confirmar o envio?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmSubmit} disabled={loading}>
                {loading ? "Enviando..." : "Confirmar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showNewMedicationDialog} onOpenChange={setShowNewMedicationDialog}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle>Cadastrar Novo {newItemType === "medication" ? "Medicamento" : "Procedimento"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateMedication} className="space-y-4">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={newItemType} onValueChange={(value: any) => setNewItemType(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="medication">Medicamento</SelectItem>
                    <SelectItem value="procedure">Procedimento</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input required value={newMedication.name} onChange={(e) => setNewMedication({ ...newMedication, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Input value={newMedication.description} onChange={(e) => setNewMedication({ ...newMedication, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Preço (R$)</Label>
                <Input type="number" step="0.01" value={newMedication.price} onChange={(e) => setNewMedication({ ...newMedication, price: e.target.value })} />
              </div>
              <div className="flex gap-3 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowNewMedicationDialog(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading} className="bg-gradient-to-r from-primary to-secondary rounded-xl">
                  {loading ? "Salvando..." : "Cadastrar"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default Medicacao;
